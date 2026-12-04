import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LngLat, setWorkerUrl, type PositionAnchor } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import Supercluster from "supercluster";
import Map, { AttributionControl, Layer, Marker, Popup, Source, type MapRef } from "react-map-gl/maplibre";
import type { Feature, Point } from "geojson";
import type { Vendor } from "./data";
import { servedAreas } from "./servedArea";
import { completedJobs, distanceMi, isLocal, office, pinPosition, referenceIcon, southEdge, vendorCoverage, type LatLng } from "./mapData";
import { Button, Checkbox, Icon } from "./ui";
import { EXIT_FULLSCREEN_ICON, FULLSCREEN_ICON, exitFullscreen, useFullscreen } from "./fullscreen";
import usOutline from "./usOutline.json";
import { coverageArea } from "./coverageArea";
import { BatchFooter, useBatches } from "./batches";
import { SignalBadge } from "./Signal";

const assets = "/assets";
setWorkerUrl(maplibreWorkerUrl);

const mapAssets = {
  list: `${assets}/205cc.svg`,
  map: `${assets}/c9352.svg`,
  location: `${assets}/4469e.svg`,
  people: `${assets}/42c14.svg`,
  favoriteOn: `${assets}/2a309.svg`,
  favoriteOff: `${assets}/f4f80.svg`,
  sectionArrow: `${assets}/1032c.svg`,
  plus: `${assets}/3c6bc.svg`,
  minus: `${assets}/e9a7e.svg`,
  legendLocal: `${assets}/d3504.svg`,
  legendOther: `${assets}/03c59.svg`,
  office: `${assets}/4c3a4.svg`,
  legendGroup: `${assets}/80b92.svg`,
  legendCoverage: `${assets}/57627.svg`,
  cardClose: `${assets}/c236e.svg`,
  jobOther: `${assets}/33f11.svg`,
  jobCompany: `${assets}/58bac.svg`,
  legendJobCompany: `${assets}/2706d.svg`,
  legendJobOther: `${assets}/d220a.svg`,
  nationwide: `${assets}/1adb2.svg`,
  travels: `${assets}/ebcd4.svg`,
};

const US_BOUNDS: [number, number, number, number] = [-125, 24.3, -66.8, 49.5];
// Panning stays US-focused, with a little slack so the whole US can be framed clear of the chips, legend and controls.
const PAN_BOUNDS: [number, number, number, number] = [
  US_BOUNDS[0] - (US_BOUNDS[2] - US_BOUNDS[0]) * 0.6,
  US_BOUNDS[1] - (US_BOUNDS[3] - US_BOUNDS[1]) * 0.6,
  US_BOUNDS[2] + (US_BOUNDS[2] - US_BOUNDS[0]) * 0.6,
  US_BOUNDS[3] + (US_BOUNDS[3] - US_BOUNDS[1]) * 0.6,
];

// US only: everything outside the US (Canada, Mexico, oceans and their labels) sits under a flat mask.
// The outline is a 1:10M generalization, so the mask fades out by city zoom (8+), where its coastline would no longer match the base map.
const US_MASK = {
  type: "Feature" as const,
  properties: {},
  geometry: {
    type: "Polygon" as const,
    coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...(usOutline as number[][][])],
  },
};
const US_BORDER = { type: "Feature" as const, properties: {}, geometry: { type: "MultiLineString" as const, coordinates: usOutline as number[][][] } };

const mercator = (point: LatLng) => ({
  x: (point.lng + 180) / 360,
  y: 0.5 - Math.log(Math.tan(Math.PI / 4 + (point.lat * Math.PI) / 360)) / (2 * Math.PI),
});
type MapMode = "local" | "other";

function MiniJobs({ jobs, fitContent = false }: { jobs: Vendor["jobs"]; fitContent?: boolean }) {
  return (
    <div className={`map-jobs${fitContent ? " map-jobs--fit" : ""}`}>
      {["Me", "Office", "Company"].map((label, index) => (
        <span key={label}>{label} <strong>{jobs[index]}</strong></span>
      ))}
    </div>
  );
}

function MapListRow({
  vendor,
  selected,
  highlighted,
  active,
  grouped,
  otherMode,
  nearOfficeJobs,
  onSelect,
  onFavorite,
  onActivate,
  onHighlight,
}: {
  vendor: Vendor;
  selected: boolean;
  highlighted: boolean;
  active: boolean;
  grouped: boolean;
  otherMode: boolean;
  nearOfficeJobs: number;
  onSelect: () => void;
  onFavorite: () => void;
  onActivate: () => void;
  onHighlight: (id: string | null) => void;
}) {
  return (
    <article
      className={`map-list-row${selected ? " is-selected" : ""}${active ? " is-active" : ""}${highlighted ? " is-highlighted" : ""}${grouped ? " is-grouped" : ""}`}
      data-vendor-id={vendor.id}
      data-nationwide={vendor.signal === "nationwide" ? "true" : undefined}
      onClick={onActivate}
      onMouseEnter={() => onHighlight(vendor.id)}
      onMouseLeave={() => onHighlight(null)}
    >
      <Checkbox checked={selected} onChange={onSelect} label={`Select ${vendor.name}`} />
      <span className={`avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
      <div className="map-list-row__body">
        <span className="vendor-name">{vendor.name}<SignalBadge vendor={vendor} /></span>
        <div className="vendor-meta">
          <span><Icon src={mapAssets.location} />{vendor.location}</span>
          <span><Icon src={mapAssets.people} />{vendor.w2} W-2</span>
        </div>
        {nearOfficeJobs > 0 ? <span className="near-office-tag"><i />{nearOfficeJobs} jobs near {office.phrase}</span> : null}
        <div className="map-list-row__details">
          <span className={`rating__label rating__label--${vendor.rating}`}>{vendor.feedback}</span>
          <small className="map-feedback-count">Feedback ({vendor.feedbackCount})</small>
        </div>
        <div className="map-list-row__jobs">
          <span className="stat__label">JOBS WITH</span>
          <MiniJobs jobs={vendor.jobs} />
        </div>
        {vendor.signal === "nationwide" ? (
          <span className="map-list-row__map-note">Nationwide · no coverage location, not on the map</span>
        ) : null}
      </div>
      <Button className="favorite" variant="icon" onClick={onFavorite} aria-label={`Toggle favorite for ${vendor.name}`}>
        <Icon src={vendor.favorite ? mapAssets.favoriteOn : mapAssets.favoriteOff} />
      </Button>
    </article>
  );
}

function VendorCard({
  maxHeight,
  vendor,
  selected,
  phaseTwo,
  nearOfficeJobs,
  onSelect,
  onClose,
  onProfile,
  onHover,
}: {
  maxHeight?: number;
  vendor: Vendor;
  selected: boolean;
  phaseTwo: boolean;
  nearOfficeJobs: number;
  onSelect: () => void;
  onClose: () => void;
  onProfile: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const locations = vendorCoverage[vendor.id] ?? [];
  // Card shows two locations (nearest to your office first); the rest collapse into "+N more".
  const cardLocations = [...locations].sort((a, b) => distanceMi(office, a) - distanceMi(office, b));
  const jobs = completedJobs[vendor.id] ?? [];
  const inside = jobs.filter((job) => locations.some((location) => distanceMi(job, location) <= location.radiusMi)).length;
  const localSub = isLocal(vendor.id);
  const companyJobs = jobs.filter((job) => job.withMyCompany).length;
  const served = servedAreas(jobs, locations).sort((a, b) => b.jobs - a.jobs).slice(0, 2);
  return (
    <div className={`vendor-card vendor-card--live vendor-card--p2`} data-popup-card style={maxHeight ? { maxHeight } : undefined} onClick={(event) => event.stopPropagation()} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <div className="vendor-card__header">
        <span className={`avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
        <div className="vendor-card__identity">
          <span className="vendor-name">{vendor.name}</span>
          <div className="vendor-meta">
            <span><Icon src={mapAssets.location} />{vendor.location}</span>
            <span><Icon src={mapAssets.people} />{vendor.w2} W-2</span>
          </div>
        </div>
        <Button variant="icon" className="vendor-card__close" onClick={onClose} aria-label="Close vendor card"><Icon src={mapAssets.cardClose} /></Button>
      </div>
      <div className="map-list-row__details">
        <span className={`rating__label rating__label--${vendor.rating}`}>{vendor.feedback}</span>
        <small>Feedback ({vendor.feedbackCount})</small>
      </div>
      {!localSub && vendor.signal === "travels" ? <span className="travel-tag"><Icon src={mapAssets.travels} />Travels to site</span> : null}
      {phaseTwo && !localSub && nearOfficeJobs > 0 ? <div className="works-near-callout"><i />Works near you: {nearOfficeJobs} jobs within 50 mi of {office.phrase}</div> : null}
      <div className="vendor-card__divider" />
      <div className="vendor-card__coverage">
        <span className="stat__label">COVERAGE</span>
        {cardLocations.slice(0, 2).map((location) => (
          <span key={`${location.city}-${location.radiusMi}`}>
            {location.city}, {location.state} · {location.radiusMi} mi{distanceMi(office, location) <= location.radiusMi ? ` (includes ${office.phrase})` : ""}
          </span>
        ))}
        {cardLocations.length > 2 ? (
          <span className="vendor-card__more" title={cardLocations.slice(2).map((location) => `${location.city}, ${location.state} · ${location.radiusMi} mi`).join("\n")}>+{cardLocations.length - 2} more</span>
        ) : null}
        {!localSub && locations.length ? <span className="vendor-card__far">Doesn’t include {office.phrase} · {vendor.location.split(" · ")[1] ?? `${Math.round(distanceMi(office, locations[0]))} mi`} away</span> : null}
      </div>
      {phaseTwo ? (
        <div className="vendor-card__completed">
          <span className="stat__label">COMPLETED JOBS · LAST 3 YEARS</span>
          {jobs.length ? (
            <><span>{jobs.length} jobs · {inside} inside coverage, {jobs.length - inside} outside</span><span>{companyJobs} with your company (solid teal dots)</span>
            {served.map((area) => (
              <span className="vendor-card__reach" key={area.location.city}><i />80% of jobs within {area.reachMi} mi of {area.location.city} (claims {area.location.radiusMi} mi)</span>
            ))}</>
          ) : <span>No completed jobs in the last 3 years</span>}
        </div>
      ) : null}
      <div className="vendor-card__stats">
        <div><span className="stat__label">TIME TO QUOTE</span><strong>{vendor.quote}</strong></div>
        <div><span className="stat__label">FIRST TIME FIX</span><strong>{vendor.fix}</strong></div>
      </div>
      <div className="vendor-card__jobs"><span className="stat__label">JOBS WITH</span><MiniJobs jobs={vendor.jobs} fitContent /></div>
      <div className="vendor-card__footer">
        <div className="vendor-card__divider" />
        <div className="vendor-card__actions">
          <div className="vendor-card__select"><Checkbox checked={selected} onChange={onSelect} label={`Add ${vendor.name} to request`} /><span>Add to request</span></div>
          <Button variant="jump" onClick={onProfile}>View profile</Button>
        </div>
      </div>
    </div>
  );
}

type VendorPointProperties = { vendorId: string };
type VendorCluster = Supercluster<VendorPointProperties, Record<string, never>>;

function makeClusterIndex(vendors: Vendor[]) {
  const index = new Supercluster<VendorPointProperties, Record<string, never>>({ radius: 40, maxZoom: 14 });
  const points: Array<Feature<Point, VendorPointProperties>> = vendors.flatMap((vendor) => {
    const location = pinPosition(vendor.id);
    return location ? [{
      type: "Feature",
      properties: { vendorId: vendor.id },
      geometry: { type: "Point", coordinates: [location.lng, location.lat] },
    }] : [];
  });
  index.load(points);
  return index;
}

const leafKey = (ids: string[]) => [...ids].sort().join(",");

/** Strongest relationship wins: me > office > company. */
function relationshipText(vendor: Vendor) {
  const [me, officeJobs, company] = vendor.jobs;
  const count = (value: number, who: string) => `${value} ${value === 1 ? "job" : "jobs"} with ${who}`;
  if (me > 0) return count(me, "me");
  if (officeJobs > 0) return count(officeJobs, "office");
  if (company > 0) return count(company, "company");
  return "No jobs yet";
}

type Placement = { anchor: PositionAnchor; offset: [number, number]; position?: LatLng; maxHeight?: number; side?: "left" | "right" };
type Size = { w: number; h: number };
type Rect = { left: number; top: number; right: number; bottom: number };
type Padding = { top: number; bottom: number; left: number; right: number };

const PIN_OFFSET = 34;
const EDGE = 8;

function anchorVector(anchor: PositionAnchor, distance: number): [number, number] {
  const diagonal = distance / Math.SQRT2;
  switch (anchor) {
    case "bottom": return [0, -distance];
    case "top": return [0, distance];
    case "left": return [distance, 0];
    case "right": return [-distance, 0];
    case "top-left": return [diagonal, diagonal];
    case "top-right": return [-diagonal, diagonal];
    case "bottom-left": return [diagonal, -diagonal];
    case "bottom-right": return [-diagonal, -diagonal];
    default: return [0, 0];
  }
}

function anchoredRect(anchor: PositionAnchor, x: number, y: number, size: Size): Rect {
  const { w, h } = size;
  const left = anchor.endsWith("left") || anchor === "left" ? x : anchor.endsWith("right") || anchor === "right" ? x - w : x - w / 2;
  const top = anchor.startsWith("top") ? y : anchor.startsWith("bottom") ? y - h : y - h / 2;
  return { left, top, right: left + w, bottom: top + h };
}

const intersection = (a: Rect, b: Rect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

const VENDOR_ANCHORS: PositionAnchor[] = ["bottom", "top", "left", "right", "bottom-left", "bottom-right", "top-left", "top-right"];
const GROUP_ANCHORS: PositionAnchor[] = ["left", "right", "bottom", "top", "bottom-left", "bottom-right", "top-left", "top-right"];

type ClusterSelection = {
  key: string;
  position: LatLng;
  vendors: Vendor[];
  expansionZoom: number;
  kind: "local" | "other";
  placement: Placement;
} | null;

function Pin({ vendor, kind, activeId, hoveredId, phaseTwo }: {
  vendor: Vendor;
  kind: "local" | "other";
  activeId: string | null;
  hoveredId: string | null;
  phaseTwo: boolean;
}) {
  const selected = activeId === vendor.id;
  const classes = [
    "live-pin",
    `avatar--${vendor.avatar}`,
    kind === "other" ? "is-other" : "",
    selected ? "is-selected" : "",
    hoveredId === vendor.id ? "is-highlighted" : "",
    phaseTwo && activeId && !selected ? "is-dimmed" : "",
  ].filter(Boolean).join(" ");
  return (
    <span className="live-pin-wrap">
      <span className={classes}>{vendor.initials}</span>
      {hoveredId === vendor.id && !selected ? <span className="pin-tip" role="tooltip">{vendor.name}</span> : null}
    </span>
  );
}

function LiveMap({
  localVendors,
  otherVendors,
  hoveredId,
  activeVendor,
  selected,
  mode,
  phaseTwo,
  onHighlight,
  onActivate,
  onSelect,
  onViewOther,
  onMode,
  onGroupHighlight,
  onViewProfile,
}: {
  localVendors: Vendor[];
  otherVendors: Vendor[];
  hoveredId: string | null;
  activeVendor: Vendor | null;
  selected: Set<string>;
  mode: MapMode;
  phaseTwo: boolean;
  onHighlight: (id: string | null) => void;
  onActivate: (vendor: Vendor | null) => void;
  onSelect: (id: string) => void;
  onViewOther: () => void;
  onMode: (mode: MapMode) => void;
  onGroupHighlight: (ids: string[]) => void;
  onViewProfile: (id: string) => void;
}) {
  const mapRef = useRef<MapRef>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);
  const [full, toggleFull] = useFullscreen(canvasRef);
  const [cluster, setCluster] = useState<ClusterSelection>(null);
  const [vendorPopup, setVendorPopup] = useState<Placement | null>(null);
  const [canvasHeight, setCanvasHeight] = useState(600);
  const [cardSize, setCardSize] = useState<Size>({ w: 320, h: 360 });
  // A thin line from the card to its pin, so the card reads as belonging to that pin wherever it sits.
  const [leader, setLeader] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [cardHover, setCardHover] = useState(false);
  // The view before a sub was selected; closing the card (×, Esc, empty map) goes back to it.
  const savedView = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const restoreView = useRef(false);
  const [showCoverage, setShowCoverage] = useState(true);
  // Coverage labels (city · radius) show only while that coverage area is hovered.
  const [hoveredCoverage, setHoveredCoverage] = useState<number | null>(null);
  useEffect(() => setHoveredCoverage(null), [activeVendor?.id]);
  const [showJobs, setShowJobs] = useState(true);
  const [outsideOther, setOutsideOther] = useState(otherVendors.filter((vendor) => vendor.signal !== "nationwide").length);
  const [viewport, setViewport] = useState<{ bounds: [number, number, number, number]; zoom: number }>({ bounds: [-125, 24.3, -66.8, 49.5], zoom: 9 });
  const nationwideCount = otherVendors.filter((vendor) => vendor.signal === "nationwide").length;
  const mappableOther = useMemo(() => otherVendors.filter((vendor) => pinPosition(vendor.id)), [otherVendors]);
  const activeId = activeVendor?.id ?? null;
  const activeLocations = useMemo(() => (activeId ? vendorCoverage[activeId] ?? [] : []), [activeId]);
  const activeJobs = useMemo(() => (activeId ? completedJobs[activeId] ?? [] : []), [activeId]);
  const activeNearJobs = activeJobs.filter((job) => distanceMi(office, job) <= 50).length;
  const activePin = activeId ? pinPosition(activeId) : null;
  // The selected sub is always drawn as its own pin, so it is left out of the clusters.
  const clusterLocal = useMemo(() => localVendors.filter((vendor) => vendor.id !== activeId), [localVendors, activeId]);
  const clusterOther = useMemo(() => mappableOther.filter((vendor) => vendor.id !== activeId), [mappableOther, activeId]);
  const localIndex = useMemo(() => makeClusterIndex(clusterLocal), [clusterLocal]);
  const otherIndex = useMemo(() => makeClusterIndex(clusterOther), [clusterOther]);
  const colors = useMemo(() => {
    const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return { mask: token("--gray-20"), indigo: token("--indigo-60"), gray: token("--gray-70"), white: token("--white"), teal: token("--teal-60"), tealDark: token("--teal-80") };
  }, []);
  // Real circles around each coverage location, trimmed to land (no coverage drawn over the ocean).
  const coverageAreas = useMemo(() => activeLocations.map(coverageArea), [activeLocations]);
  const coverageGeoJson = useMemo(() => ({ type: "FeatureCollection" as const, features: coverageAreas.map((area, index) => ({ ...area.fill, properties: { index } })) }), [coverageAreas]);
  const coverageEdgeGeoJson = useMemo(() => ({ type: "FeatureCollection" as const, features: coverageAreas.map((area) => area.edge) }), [coverageAreas]);
  const activeServed = useMemo(() => servedAreas(activeJobs, activeLocations), [activeJobs, activeLocations]);
  const servedGeoJson = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: activeServed.map((area) => ({
      type: "Feature" as const,
      properties: {},
      geometry: { type: "Polygon" as const, coordinates: [[...area.outline, area.outline[0]].map((p) => [p.lng, p.lat])] },
    })),
  }), [activeServed]);
  const jobsGeoJson = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: activeJobs.map((job) => ({
      type: "Feature" as const,
      properties: { withMyCompany: job.withMyCompany },
      geometry: { type: "Point" as const, coordinates: [job.lng, job.lat] },
    })),
  }), [activeJobs]);

  /** Rectangles (relative to the map canvas) of the controls floating over the map. */
  const overlayRects = useCallback((): Rect[] => {
    const canvas = canvasRef.current?.getBoundingClientRect();
    if (!canvas) return [];
    return [chipsRef.current, actionsRef.current, legendRef.current].flatMap((element) => {
      const rect = element?.getBoundingClientRect();
      return rect ? [{ left: rect.left - canvas.left, top: rect.top - canvas.top, right: rect.right - canvas.left, bottom: rect.bottom - canvas.top }] : [];
    });
  }, []);

  /** Map padding that keeps pins out from under the chips (top-left), controls (top-right) and legend (bottom-left). */
  const safePadding = useCallback((): Padding => {
    const canvas = canvasRef.current?.getBoundingClientRect();
    const padding: Padding = { top: 24, bottom: 24, left: 24, right: 24 };
    if (!canvas) return { ...padding, top: 110, left: 230 };
    const chips = chipsRef.current?.getBoundingClientRect();
    const actions = actionsRef.current?.getBoundingClientRect();
    const legend = legendRef.current?.getBoundingClientRect();
    if (chips) padding.top = Math.max(padding.top, chips.bottom - canvas.top + 16);
    if (actions) padding.top = Math.max(padding.top, actions.bottom - canvas.top + 16);
    if (legend) {
      if (canvas.width >= 760) padding.left = Math.max(padding.left, legend.right - canvas.left + 16);
      else padding.bottom = Math.max(padding.bottom, canvas.bottom - legend.top + 16);
    }
    padding.top = Math.min(padding.top, canvas.height * 0.4);
    padding.left = Math.min(padding.left, canvas.width * 0.4);
    padding.bottom = Math.min(padding.bottom, canvas.height * 0.4);
    return padding;
  }, []);

  /**
   * Pins and groups that would sit on the office marker are pushed away from it (up-left when exactly on it),
   * and never into the "Your office" label below it, so the office stays readable.
   */
  const localGroupRef = useRef(false);
  const officeNudge = useCallback((location: LatLng, group = false, selectedPin = false): [number, number] => {
    const map = mapRef.current;
    if (!map) return [0, 0];
    const office2d = map.project([office.lng, office.lat]);
    const point = map.project([location.lng, location.lat]);
    const dx = point.x - office2d.x;
    const dy = point.y - office2d.y;
    const distance = Math.hypot(dx, dy);
    let result: [number, number] = [0, 0];
    // When the Local subs are one group at the office (zoomed out to Other), nearby Other pins and groups step clear of it.
    const reach = selectedPin ? 50 : localGroupRef.current ? (group ? 60 : 54) : 38;
    if (distance < reach) {
      // The selected pin sits straight above the office marker; others are pushed up-left (pins) or up-right (groups).
      let ux = selectedPin ? 0 : group ? 0.83 : -0.55;
      let uy = selectedPin ? -1 : group ? -0.55 : -0.83;
      if (distance > 1 && !selectedPin) { ux = dx / distance; uy = dy / distance; }
      if (uy > 0 && Math.abs(ux) < 0.8) { uy = -uy; }
      result = [ux * reach - dx, uy * reach - dy];
    }
    // In Phase 2 the other pins and groups also step aside for the selected pin (which carries its own nudge).
    if (phaseTwo && activePin && !selectedPin) {
      const base = map.project([activePin.lng, activePin.lat]);
      const ox = base.x - office2d.x;
      const oy = base.y - office2d.y;
      const od = Math.hypot(ox, oy);
      const sel = od < 50 ? (od > 1 ? [office2d.x + (ox / od) * 50, office2d.y + (oy / od) * 50] : [office2d.x, office2d.y - 50]) : [base.x, base.y];
      const px = point.x + result[0] - sel[0];
      const py = point.y + result[1] - sel[1];
      const pd = Math.hypot(px, py);
      const gap = group ? 52 : 46;
      if (pd < gap) {
        const vx = pd > 1 ? px / pd : group ? 1 : -1;
        const vy = pd > 1 ? py / pd : 0;
        result = [result[0] + vx * gap - px, result[1] + vy * gap - py];
      }
    }
    return result;
  }, [phaseTwo, activePin]);

  /** Pick the anchor that keeps a popup of `size` inside the map and clear of the overlays; pan if nothing fits. */
  const placePopup = useCallback((location: LatLng, nudge: [number, number], size: Size, anchors: PositionAnchor[], distance: number): Placement => {
    const map = mapRef.current;
    const canvas = canvasRef.current?.getBoundingClientRect();
    const fallback: Placement = { anchor: "bottom", offset: [nudge[0], nudge[1] - distance] };
    if (!map || !canvas) return fallback;
    const point = map.project([location.lng, location.lat]);
    const overlays = overlayRects();
    let best: { placement: Placement; score: number; dx: number; dy: number } | null = null;
    for (const anchor of anchors) {
      const vector = anchorVector(anchor, distance);
      const offset: [number, number] = [nudge[0] + vector[0], nudge[1] + vector[1]];
      const rect = anchoredRect(anchor, point.x + offset[0], point.y + offset[1], size);
      const dx = rect.left < EDGE ? rect.left - EDGE : rect.right > canvas.width - EDGE ? rect.right - (canvas.width - EDGE) : 0;
      const dy = rect.top < EDGE ? rect.top - EDGE : rect.bottom > canvas.height - EDGE ? rect.bottom - (canvas.height - EDGE) : 0;
      const overlap = overlays.reduce((sum, overlay) => sum + intersection(rect, overlay), 0);
      const score = (Math.abs(dx) + Math.abs(dy)) * 20 + overlap / 200;
      if (!best || score < best.score) best = { placement: { anchor, offset }, score, dx, dy };
    }
    if (!best) return fallback;
    if (best.dx || best.dy) map.panBy([best.dx, best.dy], { duration: 250 });
    return best.placement;
  }, [overlayRects]);

  /** The vendor card docks in a strip on the right, below the controls, beside the coverage circles instead of on top of them. */
  const cardLayout = useCallback((size: Size) => {
    const canvas = canvasRef.current?.getBoundingClientRect();
    if (!canvas) return { reserve: 0, top: EDGE, right: 16, maxHeight: 400 };
    const actions = actionsRef.current?.getBoundingClientRect();
    // Phase 2: the card tucks under the "Show" bar, left of the zoom buttons, so it keeps its full height.
    const layers = phaseTwo ? canvasRef.current?.querySelector<HTMLElement>(".map-layers")?.getBoundingClientRect() : undefined;
    const right = layers ? canvas.right - layers.right : 16;
    const top = layers ? layers.bottom - canvas.top + 4 : actions ? actions.bottom - canvas.top + EDGE : EDGE;
    const reserve = size.w + right + 24;
    return {
      reserve: canvas.width - safePadding().left - reserve - 24 >= 200 ? reserve : 0,
      top,
      right,
      maxHeight: Math.max(240, canvas.height - top - (layers ? 6 : EDGE)),
    };
  }, [phaseTwo, safePadding]);

  /** Vendor card: docked right, level with the pin when there is room; narrow maps put it beside the pin instead. */
  const placeCard = useCallback((pin: LatLng, size: Size): Placement => {
    const map = mapRef.current;
    const canvas = canvasRef.current?.getBoundingClientRect();
    const layout = cardLayout(size);
    if (!layout.reserve || !map || !canvas) {
      return { ...placePopup(pin, officeNudge(pin), { w: size.w, h: Math.min(size.h, canvas ? canvas.height - 2 * EDGE : size.h) }, VENDOR_ANCHORS, PIN_OFFSET), maxHeight: canvas ? canvas.height - 2 * EDGE : undefined };
    }
    const height = Math.min(size.h, layout.maxHeight);
    // Attach the card to the selected pin (as in Figma UC2): right of the pin, level with it; flip left when there is no room.
    const point = map.project([pin.lng, pin.lat]);
    const maxLeft = canvas.width - layout.right - size.w;
    // Sit just past the right edge of the sub's coverage, so the card reads as belonging to it without covering it.
    const coverageRight = coverageAreas.reduce((edge, area) => Math.max(edge, ...area.points.map(({ lng, lat }) => map.project([lng, lat]).x)), point.x);
    const coverageLeft = coverageAreas.reduce((edge, area) => Math.min(edge, ...area.points.map(({ lng, lat }) => map.project([lng, lat]).x)), point.x);
    // 1) right of the coverage, 2) left of it, 3) right of the pin, 4) left of the pin. The pin itself is never covered.
    const candidates = [
      Math.max(point.x + PIN_OFFSET, coverageRight + 16),
      Math.min(point.x - PIN_OFFSET - size.w, coverageLeft - 16 - size.w),
      point.x + PIN_OFFSET,
      point.x - PIN_OFFSET - size.w,
    ];
    const fits = (left: number) => left >= EDGE && left <= maxLeft;
    const left = candidates.find(fits) ?? Math.max(EDGE, Math.min(maxLeft, point.x + PIN_OFFSET));
    const top = Math.min(Math.max(point.y - height / 2, layout.top), canvas.height - 6 - height);
    const position = map.unproject([left, top]);
    return { anchor: "top-left", offset: [0, 0], position: { lat: position.lat, lng: position.lng }, maxHeight: layout.maxHeight, side: left > point.x ? "right" : "left" };
  }, [cardLayout, officeNudge, placePopup, coverageAreas]);

  /**
   * Fit the map to `points` with padding for the chips, controls and legend. The legend can be cleared either by
   * padding the left or the bottom, so the first padding whose resulting camera keeps every point out from under
   * an overlay wins.
   */
  const fitTo = useCallback((points: LatLng[], options: { maxZoom: number; duration?: number; reserveRight?: number }) => {
    const map = mapRef.current;
    const canvas = canvasRef.current?.getBoundingClientRect();
    if (!map || !canvas || !points.length) return;
    const west = Math.min(...points.map((point) => point.lng));
    const east = Math.max(...points.map((point) => point.lng));
    const south = Math.min(...points.map((point) => point.lat));
    const north = Math.max(...points.map((point) => point.lat));
    const bounds: [[number, number], [number, number]] = [[west, south], [east, north]];
    const base = safePadding();
    base.right += options.reserveRight ?? 0;
    const legend = legendRef.current?.getBoundingClientRect();
    const legendHeight = legend ? legend.height + 16 + (canvas.bottom - legend.bottom) : 0;
    const variants: Padding[] = [
      base,
      { ...base, left: 24, bottom: Math.max(base.bottom, legendHeight) },
      { ...base, bottom: Math.max(base.bottom, legendHeight) },
    ].map((padding) => ({ ...padding, bottom: Math.min(padding.bottom, canvas.height * 0.45) }));
    const overlays = overlayRects();
    if (options.reserveRight) overlays.push({ left: canvas.width - options.reserveRight, top: 0, right: canvas.width, bottom: canvas.height });
    const clear = (padding: Padding) => {
      const camera = map.cameraForBounds(bounds, { padding, maxZoom: options.maxZoom });
      if (!camera?.center || camera.zoom === undefined) return false;
      const centreLngLat = LngLat.convert(camera.center);
      const centre = mercator({ lat: centreLngLat.lat, lng: centreLngLat.lng });
      const scale = 512 * 2 ** camera.zoom;
      return points.every((point) => {
        const projected = mercator(point);
        const x = (projected.x - centre.x) * scale + canvas.width / 2;
        const y = (projected.y - centre.y) * scale + canvas.height / 2;
        return !overlays.some((overlay) => x > overlay.left - 14 && x < overlay.right + 14 && y > overlay.top - 14 && y < overlay.bottom + 14);
      });
    };
    const padding = variants.find(clear) ?? variants[variants.length - 1];
    map.fitBounds(bounds, { padding, maxZoom: options.maxZoom, duration: options.duration ?? 600 });
  }, [overlayRects, safePadding]);

  const localPoints = useMemo(() => [
    { lat: office.lat, lng: office.lng },
    // Project site: always show about 25 mi around the site, even when the Local subs sit right on it (or there are none).
    ...(office.kind === "site" ? [{ lat: office.lat + 0.36, lng: office.lng }, { lat: office.lat - 0.36, lng: office.lng }] : []),
    ...localVendors.flatMap((vendor) => pinPosition(vendor.id) ?? []),
  ], [localVendors]);
  const initialBounds = useMemo((): [number, number, number, number] => [
    Math.min(...localPoints.map((point) => point.lng)), Math.min(...localPoints.map((point) => point.lat)),
    Math.max(...localPoints.map((point) => point.lng)), Math.max(...localPoints.map((point) => point.lat)),
  ], [localPoints]);

  useEffect(() => {
    setShowCoverage(true);
    setShowJobs(true);
  }, [activeId]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCluster(null);
        onGroupHighlight([]);
        closeCardRef.current();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onGroupHighlight]);

  // Selecting a sub fits the map to all of its coverage circles, then opens the card beside the pin.
  useEffect(() => {
    setVendorPopup(null);
    setLeader(null);
    setCardHover(false);
    const map = mapRef.current;
    if (map && !activeId) {
      // Closed with ×, Esc or a click on empty map: go back to where the buyer was before picking the sub.
      if (restoreView.current && savedView.current) map.easeTo({ center: savedView.current.center, zoom: savedView.current.zoom, duration: 500 });
      savedView.current = null;
      restoreView.current = false;
      return;
    }
    if (!map || !activeId || !activePin) return;
    if (!savedView.current) { const center = map.getCenter(); savedView.current = { center: [center.lng, center.lat], zoom: map.getZoom() }; }
    const points: LatLng[] = coverageAreas.flatMap((area) => area.points);
    // An Other sub that works near the office: keep those jobs (and so the office) in view in Phase 2.
    if (phaseTwo && !isLocal(activeId)) points.push(...activeJobs.filter((job) => distanceMi(office, job) <= 50));
    // Phase 2: keep the office-area jobs of a Local sub in view too (they are drawn around the office).
    if (phaseTwo && isLocal(activeId)) points.push(...activeJobs.filter((job) => distanceMi(office, job) <= 60));
    // An Other sub: keep your office in view too, so you can see how far away it is.
    if (!isLocal(activeId)) {
      const lats = [...points.map((point) => point.lat), office.lat];
      // A little room below the office for its "Your office" label.
      points.push({ lat: office.lat, lng: office.lng }, { lat: office.lat - (Math.max(...lats) - Math.min(...lats)) * 0.1, lng: office.lng });
    }
    let opened = false;
    let timer = 0;
    const open = () => {
      if (opened) return;
      opened = true;
      window.clearTimeout(timer);
      setVendorPopup(placeCard(activePin, cardSize));
    };
    const reserve = cardLayout(cardSize).reserve;
    if (points.length) fitTo(points, { maxZoom: 13, reserveRight: reserve });
    else map.panTo([activePin.lng, activePin.lat]);
    map.once("moveend", open);
    timer = window.setTimeout(open, 900);
    return () => { window.clearTimeout(timer); map.off("moveend", open); };
    // Only re-run when the selected sub changes; phase/card size are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Re-measure the card once it is on screen and re-anchor if its size differs from the estimate.
  useEffect(() => {
    if (!vendorPopup) return;
    const card = canvasRef.current?.querySelector<HTMLElement>("[data-popup-card]");
    if (!card) return;
    const next = { w: card.offsetWidth, h: card.offsetHeight };
    if (Math.abs(next.w - cardSize.w) > 3 || Math.abs(next.h - cardSize.h) > 3) setCardSize(next);
  }, [vendorPopup, phaseTwo, cardSize]);

  useEffect(() => {
    if (!vendorPopup || !activePin) return;
    setVendorPopup(placeCard(activePin, cardSize));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardSize, phaseTwo]);

  const closeCard = () => {
    if (activeId) restoreView.current = true;
    onActivate(null);
  };
  const closeCardRef = useRef(closeCard);
  closeCardRef.current = closeCard;

  /** Draw the line from the selected pin to the nearest edge of its card. */
  const updateLeader = () => {
    const map = mapRef.current;
    const canvas = canvasRef.current?.getBoundingClientRect();
    const card = canvasRef.current?.querySelector<HTMLElement>("[data-popup-card]")?.getBoundingClientRect();
    if (!map || !canvas || !card || !activePin) { setLeader(null); return; }
    const nudge = officeNudge(activePin, false, phaseTwo);
    const pin = map.project([activePin.lng, activePin.lat]);
    const px = pin.x + nudge[0];
    const py = pin.y + nudge[1];
    const left = card.left - canvas.left;
    const right = card.right - canvas.left;
    const top = card.top - canvas.top;
    const bottom = card.bottom - canvas.top;
    const x2 = left >= px ? left : right <= px ? right : px;
    const y2 = Math.min(Math.max(py, top + 24), bottom - 24);
    const length = Math.hypot(x2 - px, y2 - py);
    const radius = 28;
    if (length < radius + 12) { setLeader(null); return; }
    setLeader({ x1: px + ((x2 - px) / length) * radius, y1: py + ((y2 - py) / length) * radius, x2, y2 });
  };

  // After the buyer zooms or pans, move the card again so it never covers the pin (flipping sides when needed).
  const onMoveEnd = () => {
    updateViewport();
    if (activePin && vendorPopup) setVendorPopup(placeCard(activePin, cardSize));
  };

  useEffect(() => {
    if (!vendorPopup) { setLeader(null); return; }
    const id = requestAnimationFrame(updateLeader);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorPopup, cardSize]);

  const updateViewport = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    setCanvasHeight(map.getCanvas().clientHeight);
    const bounds = map.getBounds();
    setViewport({ bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()], zoom: map.getZoom() });
    setOutsideOther(mappableOther.filter((vendor) => {
      const location = pinPosition(vendor.id);
      return location ? !bounds.contains([location.lng, location.lat]) : false;
    }).length);
  }, [mappableOther]);

  // The map instance is created after mount; pick up its first camera even if the style is slow to load.
  useEffect(() => {
    let tries = 0;
    const id = window.setInterval(() => {
      tries += 1;
      if (mapRef.current) { updateViewport(); window.clearInterval(id); } else if (tries > 40) window.clearInterval(id);
    }, 50);
    return () => window.clearInterval(id);
  }, [updateViewport]);

  const openOther = () => {
    fitTo([{ lng: office.lng, lat: office.lat }, ...mappableOther.map((vendor) => pinPosition(vendor.id)!)], { maxZoom: 9 });
    onMode("other");
    setCluster(null);
    onGroupHighlight([]);
  };

  const backLocal = () => {
    if (phaseTwo && activeVendor && !isLocal(activeVendor.id)) onActivate(null);
    fitTo(localPoints, { maxZoom: 10 });
    onMode("local");
    setCluster(null);
    onGroupHighlight([]);
  };

  // Zoom just enough to split the group (cluster expansion zoom), keeping the office in view when that still splits it.
  const splitCluster = () => {
    const map = mapRef.current;
    if (!map || !cluster) return;
    const points = cluster.vendors.map((vendor) => pinPosition(vendor.id)!);
    const target = Math.min(13, cluster.expansionZoom);
    const withOffice = [...points, { lng: office.lng, lat: office.lat }];
    const camera = map.cameraForBounds(
      [[Math.min(...withOffice.map((p) => p.lng)), Math.min(...withOffice.map((p) => p.lat))], [Math.max(...withOffice.map((p) => p.lng)), Math.max(...withOffice.map((p) => p.lat))]],
      { padding: safePadding(), maxZoom: 13 },
    );
    if (camera && camera.zoom !== undefined && camera.zoom >= target && camera.center) {
      map.easeTo({ center: camera.center, zoom: camera.zoom, duration: 600 });
    } else {
      const padding = safePadding();
      const west = Math.min(...points.map((p) => p.lng));
      const east = Math.max(...points.map((p) => p.lng));
      const south = Math.min(...points.map((p) => p.lat));
      const north = Math.max(...points.map((p) => p.lat));
      map.easeTo({ center: [(west + east) / 2, (south + north) / 2], zoom: target, offset: [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2], duration: 600 });
    }
    onGroupHighlight(cluster.vendors.map((vendor) => vendor.id));
    setCluster(null);
  };

  const groupSize = (count: number): Size => ({ w: 300, h: Math.min(60 + count * 52 + 44, 400) });

  const renderClusters = (index: VendorCluster, vendors: Vendor[], kind: "local" | "other") => {
    const byId = new globalThis.Map(vendors.map((vendor, order) => [vendor.id, { vendor, order }]));
    const queryZoom = viewport.zoom >= 14 ? 16 : Math.floor(viewport.zoom);
    return index.getClusters(viewport.bounds, queryZoom).map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const properties = feature.properties;
      if ("cluster" in properties && properties.cluster) {
        const clusterId = properties.cluster_id;
        const key = `${kind}-cluster-${clusterId}`;
        const leafIds = index.getLeaves(clusterId, Infinity).map((leaf) => leaf.properties.vendorId);
        const hoveredInside = hoveredId !== null && leafIds.includes(hoveredId);
        const isSelectedGroup = cluster?.kind === kind && cluster.vendors.length === properties.point_count
          && leafKey(index.getLeaves(clusterId, Infinity).map((leaf) => leaf.properties.vendorId)) === cluster.key;
        return (
          <Marker key={key} longitude={lng} latitude={lat} anchor="center" offset={officeNudge({ lat, lng }, true)} style={{ zIndex: isSelectedGroup ? 6 : 3 }}>
            <Button
              variant="icon"
              className="map-marker-button"
              aria-label={`Open group of ${properties.point_count} ${kind} subcontractors`}
              onClick={(event) => {
                event.stopPropagation();
                const leaves = index.getLeaves(clusterId, Infinity)
                  .map((leaf) => byId.get(leaf.properties.vendorId))
                  .filter((entry): entry is { vendor: Vendor; order: number } => Boolean(entry))
                  .sort((a, b) => a.order - b.order)
                  .map((entry) => entry.vendor);
                setVendorPopup(null);
                onActivate(null);
                setCluster({
                  key: leafKey(leaves.map((vendor) => vendor.id)),
                  position: { lat, lng },
                  vendors: leaves,
                  expansionZoom: index.getClusterExpansionZoom(clusterId),
                  kind,
                  placement: placePopup({ lat, lng }, officeNudge({ lat, lng }, true), groupSize(leaves.length), GROUP_ANCHORS, 36),
                });
                onGroupHighlight(leaves.map((vendor) => vendor.id));
              }}
            >
              <span className={`live-cluster${isSelectedGroup ? " is-selected" : ""}${hoveredInside && !isSelectedGroup ? " is-highlighted" : ""}${phaseTwo && activeId ? " is-dimmed" : ""}`}>{properties.point_count}</span>
            </Button>
          </Marker>
        );
      }
      const entry = byId.get(properties.vendorId);
      if (!entry) return null;
      return renderPin(entry.vendor, kind, { lng, lat });
    });
  };

  const renderPin = (vendor: Vendor, kind: "local" | "other", position: LatLng) => (
    <Marker
      key={`${kind}-${vendor.id}`}
      longitude={position.lng}
      latitude={position.lat}
      anchor="center"
      offset={officeNudge(position, false, phaseTwo && activeId === vendor.id)}
      style={{ zIndex: activeId === vendor.id ? 10 : 4 }}
    >
      <Button
        variant="icon"
        className="map-marker-button"
        aria-label={`Open ${vendor.name}`}
        onMouseEnter={() => onHighlight(vendor.id)}
        onMouseLeave={() => onHighlight(null)}
        onClick={(event) => { event.stopPropagation(); setCluster(null); onActivate(vendor); }}
      >
        <Pin vendor={vendor} kind={kind} activeId={activeId} hoveredId={hoveredId} phaseTwo={phaseTwo} />
      </Button>
    </Marker>
  );

  // Zoomed far out in "Other", the Local subs read as one Local group at the office (Figma UC3).
  const localGroup = mode === "other" && (viewport.zoom < 8 || (phaseTwo && Boolean(activeVendor) && !isLocal(activeVendor!.id) && viewport.zoom < 10));
  localGroupRef.current = localGroup;
  const localCentre = useMemo(() => {
    const points = clusterLocal.flatMap((vendor) => pinPosition(vendor.id) ?? []);
    return { lat: points.reduce((sum, point) => sum + point.lat, 0) / Math.max(1, points.length), lng: points.reduce((sum, point) => sum + point.lng, 0) / Math.max(1, points.length) };
  }, [clusterLocal]);

  return (
    <div className={`map-canvas map-canvas--live${cardHover ? " is-card-hover" : ""}`} ref={canvasRef}>

      <Map
        ref={mapRef}
        mapStyle="https://tiles.openfreemap.org/styles/liberty"
        initialViewState={{
          longitude: office.lng,
          latitude: office.lat,
          zoom: 9,
          bounds: initialBounds,
          fitBoundsOptions: { padding: { top: 110, bottom: 24, left: 230, right: 24 }, maxZoom: 10 },
        }}
        minZoom={2.5}
        maxZoom={16}
        maxBounds={PAN_BOUNDS}
        renderWorldCopies={false}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        attributionControl={false}
        onLoad={() => { fitTo(localPoints, { maxZoom: 10, duration: 0 }); updateViewport(); }}
        onMoveEnd={onMoveEnd}
        interactiveLayerIds={activeVendor && showCoverage ? ["selected-vendor-coverage-fill"] : []}
        onMouseMove={(event) => { const feature = event.features?.[0]; setHoveredCoverage(feature ? Number(feature.properties?.index) : null); }}
        onMouseOut={() => setHoveredCoverage(null)}
        onMove={() => { if (vendorPopup) updateLeader(); }}
        onResize={updateViewport}
        onClick={() => { setCluster(null); onGroupHighlight([]); closeCard(); }}
      >
        <AttributionControl compact />

        <Source id="us-mask" type="geojson" data={US_MASK}>
          <Layer id="us-mask-fill" type="fill" paint={{ "fill-color": colors.mask, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 1, 8, 0] }} />
        </Source>
        <Source id="us-border" type="geojson" data={US_BORDER}>
          <Layer id="us-border-line" type="line" paint={{ "line-color": colors.gray, "line-width": 1, "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 1, 8, 0] }} />
        </Source>

        {activeVendor && showCoverage && coverageGeoJson.features.length ? (
          <Source id="selected-vendor-coverage" type="geojson" data={coverageGeoJson}>
            {/* Coverage = what the sub says it serves: dashed indigo outline (over land only), lightly tinted, so it reads as a claim, not as work done. */}
            <Layer id="selected-vendor-coverage-fill" type="fill" paint={{ "fill-color": colors.indigo, "fill-opacity": ["case", ["==", ["get", "index"], hoveredCoverage ?? -1], 0.16, 0.07] }} />
          </Source>
        ) : null}
        {activeVendor && showCoverage && coverageEdgeGeoJson.features.length ? (
          <Source id="selected-vendor-coverage-edge" type="geojson" data={coverageEdgeGeoJson}>
            <Layer id="selected-vendor-coverage-line" type="line" paint={{ "line-color": colors.indigo, "line-width": 2, "line-dasharray": [3, 2] }} />
          </Source>
        ) : null}

        {phaseTwo && activeVendor && showJobs && servedGeoJson.features.length ? (
          <Source id="selected-vendor-served" type="geojson" data={servedGeoJson}>
            {/* Served area = outline around the nearest 90% of jobs per coverage location (solid teal), next to the claimed coverage (dashed indigo). */}
            <Layer id="selected-vendor-served-fill" type="fill" paint={{ "fill-color": colors.teal, "fill-opacity": 0.16 }} />
            <Layer id="selected-vendor-served-line" type="line" layout={{ "line-join": "round" }} paint={{ "line-color": colors.teal, "line-width": 2 }} />
          </Source>
        ) : null}
        {phaseTwo && activeVendor && showJobs && jobsGeoJson.features.length ? (
          <Source id="selected-vendor-jobs" type="geojson" data={jobsGeoJson}>
            {/* Jobs: solid teal = with your company, ring = another company. */}
            <Layer
              id="selected-vendor-jobs-layer"
              type="circle"
              paint={{
                "circle-radius": 4.5,
                "circle-color": ["case", ["get", "withMyCompany"], colors.tealDark, colors.white],
                "circle-stroke-color": ["case", ["get", "withMyCompany"], colors.white, colors.teal],
                "circle-stroke-width": ["case", ["get", "withMyCompany"], 1.5, 2],
              }}
            />
          </Source>
        ) : null}

        {localGroup ? (
          <Marker longitude={office.lng} latitude={office.lat} anchor="center" style={{ zIndex: 5 }}>
            <Button variant="icon" className="map-marker-button local-group" aria-label={`${clusterLocal.length} Local subs · Click to zoom in`} onClick={(event) => { event.stopPropagation(); backLocal(); }}>
              <span className="live-cluster live-cluster--local">{clusterLocal.length}</span>
              <span className="local-group__tip" role="tooltip">{clusterLocal.length} Local subs · Click to zoom in</span>
            </Button>
          </Marker>
        ) : renderClusters(localIndex, clusterLocal, "local")}
        {renderClusters(otherIndex, clusterOther, "other")}
        {activeVendor && activePin ? renderPin(activeVendor, isLocal(activeVendor.id) ? "local" : "other", activePin) : null}

        {activeVendor && showCoverage ? activeLocations.map((location, index) => {
          if (index !== hoveredCoverage) return null;
          const label = coverageAreas[index]?.labelAt ?? southEdge(location);
          return (
            <Marker key={`${location.city}-${location.radiusMi}`} longitude={label.lng} latitude={label.lat} anchor="center">
              <span className="coverage-label-live">{location.city}, {location.state} · {location.radiusMi} mi</span>
            </Marker>
          );
        }) : null}

        {/* Served labels only once zoomed in enough to read them next to the coverage labels. */}
        {phaseTwo && activeVendor && showJobs && viewport.zoom >= 6 ? activeServed.map((area) => (
          <Marker key={`served-${area.location.city}`} longitude={area.labelAt.lng} latitude={area.labelAt.lat} anchor="bottom" offset={[0, -4]}>
            <span className="served-label-live">Served · 80% within {area.reachMi} mi</span>
          </Marker>
        )) : null}

        {activeVendor && activePin && vendorPopup ? (
          <Popup
            longitude={(vendorPopup.position ?? activePin).lng}
            latitude={(vendorPopup.position ?? activePin).lat}
            anchor={vendorPopup.anchor}
            closeButton={false} focusAfterOpen={false}
            closeOnClick={false}
            offset={vendorPopup.offset}
            maxWidth="340px"
            className="vendor-live-popup"
            onClose={closeCard}
          >
            <VendorCard maxHeight={vendorPopup.maxHeight ?? canvasHeight - 16} vendor={activeVendor} selected={selected.has(activeVendor.id)} phaseTwo={phaseTwo} nearOfficeJobs={activeNearJobs} onSelect={() => onSelect(activeVendor.id)} onClose={closeCard} onProfile={() => { exitFullscreen(); onViewProfile(activeVendor.id); }} onHover={setCardHover} />
          </Popup>
        ) : null}

        {cluster ? (
          <Popup longitude={cluster.position.lng} latitude={cluster.position.lat} anchor={cluster.placement.anchor} closeButton={false} focusAfterOpen={false} closeOnClick={false} offset={cluster.placement.offset} maxWidth="320px" className="group-live-popup" onClose={() => setCluster(null)}>
            <div className="group-popover group-popover--live" onClick={(event) => event.stopPropagation()}>
              <div className="group-popover__header"><strong>{cluster.vendors.length} {cluster.kind === "local" ? "Local" : "Other"} subs in this area</strong><span>Same order as the list</span></div>
              <div className="group-popover__list">
                {cluster.vendors.map((vendor) => (
                  <Button variant="text" className="group-popover__item" key={vendor.id} onClick={() => { setCluster(null); onActivate(vendor); }}>
                    <span className={`group-avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
                    <span className="group-popover__copy"><strong>{vendor.name}</strong><span>{vendor.feedback.replace(" expectations", "")} · {relationshipText(vendor)}</span></span>
                  </Button>
                ))}
              </div>
              <div className="group-popover__footer"><Button variant="jump" onClick={splitCluster}>Zoom in to split this group</Button></div>
            </div>
          </Popup>
        ) : null}

        <Marker longitude={office.lng} latitude={office.lat} anchor="center" style={{ zIndex: 2 }}>
          <div className="office-live-shell" tabIndex={0} aria-label={`${office.label}: ${office.address}`}><span className="office-live-marker"><Icon src={referenceIcon()} /></span><span className="office-live-label">{office.label}</span><span className="office-live-tip" role="tooltip">{office.address}</span></div>
        </Marker>
      </Map>
      {leader ? (
        <svg className="card-leader" aria-hidden="true">
          <line x1={leader.x1} y1={leader.y1} x2={leader.x2} y2={leader.y2} />
          <circle cx={leader.x2} cy={leader.y2} r={3.5} />
        </svg>
      ) : null}

      <div className="map-chips" ref={chipsRef}>
        {mode === "other" ? (
          <div className="map-chip"><span>Showing {localVendors.length + mappableOther.length} of {localVendors.length + otherVendors.length} subs on the map</span><Button variant="jump" onClick={backLocal}>Back to Local</Button></div>
        ) : (
          outsideOther > 0 ? <div className="map-chip"><span>{outsideOther} Other {outsideOther === 1 ? "sub" : "subs"} outside this view</span><Button variant="jump" onClick={openOther}>Zoom out</Button></div> : null
        )}
      </div>
      <div className="live-map-actions" ref={actionsRef}>
        {phaseTwo && activeVendor ? (
          <div className="map-layers">
            <span className="map-layers__label">Show</span>
            <div className="map-layer-option"><Checkbox checked={showCoverage} onChange={() => setShowCoverage((value) => !value)} label="Show coverage areas" /><span><i className="legend-swatch legend-swatch--coverage" />Coverage areas</span></div>
            <div className="map-layer-option"><Checkbox checked={showJobs} onChange={() => setShowJobs((value) => !value)} label="Show served area" /><span><i className="legend-swatch legend-swatch--work" />Served area</span></div>
          </div>
        ) : null}
        <div className="live-map-buttons">
        <div className="zoom-controls zoom-controls--live">
          <Button variant="icon" onClick={toggleFull} aria-label={full ? "Exit full view" : "View map in full screen"} title={full ? "Exit full view" : "Full view"}><Icon src={full ? EXIT_FULLSCREEN_ICON : FULLSCREEN_ICON} /></Button>
        </div>
        <div className="zoom-controls zoom-controls--live">
          <Button variant="icon" onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in"><Icon src={mapAssets.plus} /></Button>
          <Button variant="icon" onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out"><Icon src={mapAssets.minus} /></Button>
        </div>
        </div>
      </div>
    </div>
  );
}

export function MapView({ vendors, selected, onSelect, onFavorite, onViewProfile, resetKey, onShown, segmented = true }: { vendors: Vendor[]; selected: Set<string>; onSelect: (id: string) => void; onFavorite: (id: string) => void; onViewProfile: (id: string) => void; resetKey: string; onShown: (count: number) => void; segmented?: boolean }) {
  const local = vendors.filter((vendor) => isLocal(vendor.id));
  const other = vendors.filter((vendor) => !isLocal(vendor.id));
  // The sidebar list loads 10 per segment, then 10 more on scroll. The map itself always shows every pin.
  const localBatch = useBatches(local.length, resetKey);
  const otherBatch = useBatches(other.length, resetKey);
  // Sorts other than Recommended show one combined list in the given order (no Local/Other sections).
  const allBatch = useBatches(vendors.length, resetKey);
  const shownRows = segmented ? localBatch.shown + otherBatch.shown : allBatch.shown;
  useEffect(() => { onShown(shownRows); }, [shownRows, onShown]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [activeVendorId, setActiveVendorId] = useState<string | null>(null);
  const [mode, setMode] = useState<MapMode>("local");
  // Phase 1 and Phase 2 are separate designs, so there is no on-map switch. Open the app with ?phase=2 to see Phase 2.
  const [phaseTwo] = useState(() => new URLSearchParams(window.location.search).get("phase") === "2");
  const [highlightedGroupIds, setHighlightedGroupIds] = useState<string[]>([]);
  const otherRef = useRef<HTMLDivElement>(null);
  // Each list section can be collapsed by its header. Switching map context (Zoom out / Back to Local) resets them.
  const [collapsed, setCollapsed] = useState({ local: false, other: false });
  useEffect(() => { setCollapsed({ local: mode === "other", other: false }); }, [mode]);
  const toggleSection = (section: "local" | "other") => setCollapsed((current) => ({ ...current, [section]: !current[section] }));
  const activeVendor = vendors.find((vendor) => vendor.id === activeVendorId) ?? null;

  const activate = (vendor: Vendor | null) => {
    setActiveVendorId(vendor?.id ?? null);
    // Phase 2 (Figma UC5): viewing an Other sub puts the map in the Other context.
    if (phaseTwo && vendor && !isLocal(vendor.id)) setMode("other");
    if (vendor) setHighlightedGroupIds([]);
    // Open the sub's section if it was collapsed, so its row can be shown.
    if (vendor) setCollapsed((current) => ({ ...current, [isLocal(vendor.id) ? "local" : "other"]: false }));
    // A pin can belong to a row that hasn't loaded yet: load up to it so the row can be shown.
    if (vendor && !segmented) allBatch.ensure(vendors.findIndex((row) => row.id === vendor.id));
    else if (vendor) (isLocal(vendor.id) ? localBatch.ensure(local.findIndex((row) => row.id === vendor.id)) : otherBatch.ensure(other.findIndex((row) => row.id === vendor.id)));
    if (vendor) requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-vendor-id="${vendor.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })));
  };
  const nearOfficeJobs = (vendor: Vendor) => phaseTwo && !isLocal(vendor.id) ? (completedJobs[vendor.id] ?? []).filter((job) => distanceMi(office, job) <= 50).length : 0;
  const renderRows = (rows: Vendor[]) => rows.map((vendor) => (
    <MapListRow
      key={vendor.id}
      vendor={vendor}
      selected={selected.has(vendor.id)}
      highlighted={hovered === vendor.id}
      active={activeVendorId === vendor.id}
      grouped={highlightedGroupIds.includes(vendor.id)}
      otherMode={mode === "other"}
      nearOfficeJobs={nearOfficeJobs(vendor)}
      onSelect={() => onSelect(vendor.id)}
      onFavorite={() => onFavorite(vendor.id)}
      onActivate={() => activate(vendor)}
      onHighlight={setHovered}
    />
  ));

  return (
    <div className="split-view">
      <div className="map-list-panel">
        {!segmented ? <>{renderRows(vendors.slice(0, allBatch.shown))}<BatchFooter batch={allBatch} compact /></> : <>
        {local.length > 0 ? (
          <button type="button" className={`section-title section-toggle${collapsed.local ? " is-collapsed" : ""}`} aria-expanded={!collapsed.local} onClick={() => toggleSection("local")}>
            <Icon src={mapAssets.sectionArrow} />LOCAL ({local.length})
          </button>
        ) : null}
        {collapsed.local ? null : <>{renderRows(local.slice(0, localBatch.shown))}<BatchFooter batch={localBatch} compact /></>}
        <div className="map-list-other" ref={otherRef}>
          {other.length > 0 ? (
            <button type="button" className={`section-title section-toggle${collapsed.other ? " is-collapsed" : ""}`} aria-expanded={!collapsed.other} onClick={() => toggleSection("other")}>
              <Icon src={mapAssets.sectionArrow} />OTHER ({other.length})
            </button>
          ) : null}
          {collapsed.other ? null : <>{renderRows(other.slice(0, otherBatch.shown))}<BatchFooter batch={otherBatch} compact /></>}
        </div>
        </>}
      </div>
      <LiveMap
        localVendors={local}
        otherVendors={other}
        hoveredId={hovered}
        activeVendor={activeVendor}
        selected={selected}
        mode={mode}
        phaseTwo={phaseTwo}
        onHighlight={setHovered}
        onActivate={activate}
        onSelect={onSelect}
        onViewOther={() => {
          // Land on the nationwide subs themselves, not the top of Other, and flash them so the eye finds them.
          setCollapsed((current) => ({ ...current, other: false }));
          // Nationwide subs sit at the end of Other: load the rest of Other so they are there.
          otherBatch.ensure(other.length - 1);
          allBatch.ensure(vendors.length - 1);
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-nationwide="true"]'));
            (rows[0] ?? otherRef.current)?.scrollIntoView({ behavior: "smooth", block: "start" });
            rows.forEach((row) => { row.classList.remove("is-flash"); void row.offsetWidth; row.classList.add("is-flash"); });
          }));
        }}
        onMode={setMode}
        onGroupHighlight={setHighlightedGroupIds}
        onViewProfile={onViewProfile}
      />
    </div>
  );
}

export const mapToggleIcons = { list: mapAssets.list, map: mapAssets.map };
