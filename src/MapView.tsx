import { useEffect, useMemo, useRef, useState } from "react";
import circle from "@turf/circle";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import Supercluster from "supercluster";
import Map, { AttributionControl, Layer, Marker, Popup, Source, type MapRef } from "react-map-gl/maplibre";
import type { Feature, Point } from "geojson";
import type { Vendor } from "./data";
import { completedJobs, distanceMi, isLocal, office, pinLocation, southEdge, vendorCoverage, type LatLng } from "./mapData";
import { Button, Checkbox, Icon } from "./ui";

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
};

const US_BOUNDS: [number, number, number, number] = [-125, 24.3, -66.8, 49.5];
type MapMode = "local" | "other";

type ClusterSelection = {
  position: LatLng;
  vendors: Vendor[];
} | null;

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
      onClick={onActivate}
      onMouseEnter={() => onHighlight(vendor.id)}
      onMouseLeave={() => onHighlight(null)}
    >
      <Checkbox checked={selected} onChange={onSelect} label={`Select ${vendor.name}`} />
      <span className={`avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
      <div className="map-list-row__body">
        <span className="vendor-name">{vendor.name}</span>
        <div className="vendor-meta">
          <span><Icon src={mapAssets.location} />{vendor.location}</span>
          <span><Icon src={mapAssets.people} />{vendor.w2} W-2</span>
        </div>
        <div className="map-list-row__details">
          <span className={`rating__label rating__label--${vendor.rating}`}>{vendor.feedback}</span>
          <small className="map-feedback-count">Feedback ({vendor.feedbackCount})</small>
        </div>
        {nearOfficeJobs > 0 ? <span className="near-office-tag">{nearOfficeJobs} jobs near your office</span> : null}
        <div className="map-list-row__jobs">
          <span className="stat__label">JOBS WITH</span>
          <MiniJobs jobs={vendor.jobs} />
        </div>
        {otherMode && vendor.signal === "nationwide" ? (
          <span className="map-list-row__map-note">Nationwide · no coverage location, not on map</span>
        ) : null}
      </div>
      <Button className="favorite" variant="icon" onClick={onFavorite} aria-label={`Toggle favorite for ${vendor.name}`}>
        <Icon src={vendor.favorite ? mapAssets.favoriteOn : mapAssets.favoriteOff} />
      </Button>
    </article>
  );
}

function VendorCard({
  vendor,
  selected,
  phaseTwo,
  nearOfficeJobs,
  onSelect,
  onClose,
}: {
  vendor: Vendor;
  selected: boolean;
  phaseTwo: boolean;
  nearOfficeJobs: number;
  onSelect: () => void;
  onClose: () => void;
}) {
  const locations = vendorCoverage[vendor.id] ?? [];
  const jobs = completedJobs[vendor.id] ?? [];
  const inside = jobs.filter((job) => locations.some((location) => distanceMi(job, location) <= location.radiusMi)).length;
  const companyJobs = jobs.filter((job) => job.withMyCompany).length;
  return (
    <div className="vendor-card vendor-card--live" onClick={(event) => event.stopPropagation()}>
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
      {phaseTwo && nearOfficeJobs > 0 ? <div className="works-near-callout"><i />Works near you: {nearOfficeJobs} jobs within 50 mi of your office</div> : null}
      <div className="vendor-card__divider" />
      <div className="vendor-card__coverage">
        <span className="stat__label">COVERAGE</span>
        {locations.map((location) => (
          <span key={`${location.city}-${location.radiusMi}`}>
            {location.city}, {location.state} · {location.radiusMi} mi{distanceMi(office, location) <= location.radiusMi ? " (includes your office)" : ""}
          </span>
        ))}
      </div>
      {phaseTwo ? (
        <div className="vendor-card__completed">
          <span className="stat__label">COMPLETED JOBS · LAST 3 YEARS</span>
          {jobs.length ? (
            <><span>{jobs.length} jobs · {inside} inside coverage, {jobs.length - inside} outside</span><span>{companyJobs} with your company (blue dots)</span></>
          ) : <span>No completed jobs in the last 3 years</span>}
        </div>
      ) : null}
      <div className="vendor-card__stats">
        <div><span className="stat__label">TIME TO QUOTE</span><strong>{vendor.quote}</strong></div>
        <div><span className="stat__label">FIRST TIME FIX</span><strong>{vendor.fix}</strong></div>
      </div>
      <div className="vendor-card__jobs"><span className="stat__label">JOBS WITH</span><MiniJobs jobs={vendor.jobs} fitContent /></div>
      <div className="vendor-card__divider" />
      <div className="vendor-card__actions">
        <div className="vendor-card__select"><Checkbox checked={selected} onChange={onSelect} label={`Add ${vendor.name} to request`} /><span>Add to request</span></div>
        <Button variant="jump">View profile</Button>
      </div>
    </div>
  );
}

type VendorPointProperties = { vendorId: string };
type VendorCluster = Supercluster<VendorPointProperties, Record<string, never>>;

function makeClusterIndex(vendors: Vendor[]) {
  const index = new Supercluster<VendorPointProperties, Record<string, never>>({ radius: 40, maxZoom: 14 });
  const points: Array<Feature<Point, VendorPointProperties>> = vendors.flatMap((vendor) => {
    const location = pinLocation(vendor.id);
    return location ? [{
      type: "Feature",
      properties: { vendorId: vendor.id },
      geometry: { type: "Point", coordinates: [location.lng, location.lat] },
    }] : [];
  });
  index.load(points);
  return index;
}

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
  return <span className={classes}>{vendor.initials}</span>;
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
  onTogglePhaseTwo,
  onGroupHighlight,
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
  onTogglePhaseTwo: () => void;
  onGroupHighlight: (ids: string[]) => void;
}) {
  const mapRef = useRef<MapRef>(null);
  const [cluster, setCluster] = useState<ClusterSelection>(null);
  const [showCoverage, setShowCoverage] = useState(true);
  const [showJobs, setShowJobs] = useState(true);
  const [outsideOther, setOutsideOther] = useState(otherVendors.filter((vendor) => vendor.signal !== "nationwide").length);
  const [viewport, setViewport] = useState<{ bounds: [number, number, number, number]; zoom: number }>({ bounds: [-125, 24.3, -66.8, 49.5], zoom: 9 });
  const nationwideCount = otherVendors.filter((vendor) => vendor.signal === "nationwide").length;
  const mappableOther = otherVendors.filter((vendor) => pinLocation(vendor.id));
  const activeLocations = activeVendor ? vendorCoverage[activeVendor.id] ?? [] : [];
  const activeJobs = activeVendor ? completedJobs[activeVendor.id] ?? [] : [];
  const activeNearJobs = activeJobs.filter((job) => distanceMi(office, job) <= 50).length;
  const localIndex = useMemo(() => makeClusterIndex(localVendors), [localVendors]);
  const otherIndex = useMemo(() => makeClusterIndex(mappableOther), [mappableOther]);
  const colors = useMemo(() => {
    const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return { indigo: token("--indigo-60"), gray: token("--gray-70"), white: token("--white") };
  }, []);
  const coverageGeoJson = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: activeLocations.map((location) => circle([location.lng, location.lat], location.radiusMi, { units: "miles", steps: 96 })),
  }), [activeLocations]);
  const jobsGeoJson = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: activeJobs.map((job) => ({
      type: "Feature" as const,
      properties: { withMyCompany: job.withMyCompany },
      geometry: { type: "Point" as const, coordinates: [job.lng, job.lat] },
    })),
  }), [activeJobs]);

  useEffect(() => {
    setShowCoverage(true);
    setShowJobs(true);
  }, [activeVendor?.id]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCluster(null);
        onGroupHighlight([]);
        onActivate(null);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onActivate, onGroupHighlight]);

  useEffect(() => {
    const map = mapRef.current;
    const location = activeVendor ? pinLocation(activeVendor.id) : null;
    if (map && location && !map.getBounds().contains([location.lng, location.lat])) {
      map.panTo([location.lng, location.lat]);
    }
  }, [activeVendor]);

  const updateViewport = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = map.getBounds();
    setViewport({ bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()], zoom: map.getZoom() });
    setOutsideOther(mappableOther.filter((vendor) => {
      const location = pinLocation(vendor.id);
      return location ? !bounds.contains([location.lng, location.lat]) : false;
    }).length);
  };

  const openOther = () => {
    const map = mapRef.current;
    if (!map) return;
    const points = [{ lng: office.lng, lat: office.lat }, ...mappableOther.map((vendor) => pinLocation(vendor.id)!)];
    const west = Math.min(...points.map((point) => point.lng));
    const east = Math.max(...points.map((point) => point.lng));
    const south = Math.min(...points.map((point) => point.lat));
    const north = Math.max(...points.map((point) => point.lat));
    map.fitBounds([[west, south], [east, north]], { padding: 60, maxZoom: 9 });
    onMode("other");
    setCluster(null);
    onGroupHighlight([]);
  };

  const backLocal = () => {
    mapRef.current?.flyTo({ center: [office.lng, office.lat], zoom: 9 });
    onMode("local");
    setCluster(null);
    onGroupHighlight([]);
  };

  const splitCluster = () => {
    const map = mapRef.current;
    if (!map || !cluster) return;
    const points = cluster.vendors.map((vendor) => pinLocation(vendor.id)!);
    const west = Math.min(...points.map((point) => point.lng));
    const east = Math.max(...points.map((point) => point.lng));
    const south = Math.min(...points.map((point) => point.lat));
    const north = Math.max(...points.map((point) => point.lat));
    map.fitBounds([[west, south], [east, north]], { padding: 80, maxZoom: 16 });
    onGroupHighlight(cluster.vendors.map((vendor) => vendor.id));
    setCluster(null);
  };

  const renderClusters = (index: VendorCluster, vendors: Vendor[], kind: "local" | "other") => {
    const byId = new globalThis.Map(vendors.map((vendor, order) => [vendor.id, { vendor, order }]));
    const queryZoom = viewport.zoom >= 14 ? 16 : Math.floor(viewport.zoom);
    return index.getClusters(viewport.bounds, queryZoom).map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const properties = feature.properties;
      if ("cluster" in properties && properties.cluster) {
        const clusterId = properties.cluster_id;
        return (
          <Marker key={`${kind}-cluster-${clusterId}`} longitude={lng} latitude={lat} anchor="center">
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
                setCluster({ position: { lat, lng }, vendors: leaves });
                onGroupHighlight(leaves.map((vendor) => vendor.id));
              }}
            >
              <span className="live-cluster">{properties.point_count}</span>
            </Button>
          </Marker>
        );
      }
      const entry = byId.get(properties.vendorId);
      if (!entry) return null;
      return (
        <Marker key={`${kind}-${entry.vendor.id}`} longitude={lng} latitude={lat} anchor="center">
          <Button
            variant="icon"
            className="map-marker-button"
            aria-label={`Open ${entry.vendor.name}`}
            onMouseEnter={() => onHighlight(entry.vendor.id)}
            onMouseLeave={() => onHighlight(null)}
            onClick={(event) => { event.stopPropagation(); onActivate(entry.vendor); }}
          >
            <Pin vendor={entry.vendor} kind={kind} activeId={activeVendor?.id ?? null} hoveredId={hoveredId} phaseTwo={phaseTwo} />
          </Button>
        </Marker>
      );
    });
  };

  return (
    <div className="map-canvas map-canvas--live">
      <Map
        ref={mapRef}
        mapStyle="https://tiles.openfreemap.org/styles/liberty"
        initialViewState={{ longitude: office.lng, latitude: office.lat, zoom: 9 }}
        minZoom={3}
        maxZoom={16}
        maxBounds={US_BOUNDS}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        attributionControl={false}
        onLoad={updateViewport}
        onMoveEnd={updateViewport}
        onClick={() => { setCluster(null); onGroupHighlight([]); onActivate(null); }}
      >
        <AttributionControl compact customAttribution="OpenFreeMap © OpenMapTiles Data from OpenStreetMap" />

        {activeVendor && showCoverage && coverageGeoJson.features.length ? (
          <Source id="selected-vendor-coverage" type="geojson" data={coverageGeoJson}>
            <Layer id="selected-vendor-coverage-fill" type="fill" paint={{ "fill-color": colors.indigo, "fill-opacity": 0.08 }} />
            <Layer id="selected-vendor-coverage-line" type="line" paint={{ "line-color": colors.indigo, "line-width": 1.5 }} />
          </Source>
        ) : null}

        {phaseTwo && activeVendor && showJobs && jobsGeoJson.features.length ? (
          <Source id="selected-vendor-jobs" type="geojson" data={jobsGeoJson}>
            <Layer
              id="selected-vendor-jobs-layer"
              type="circle"
              paint={{
                "circle-radius": 5,
                "circle-color": ["case", ["get", "withMyCompany"], colors.indigo, colors.gray],
                "circle-stroke-color": colors.white,
                "circle-stroke-width": 1.5,
              }}
            />
          </Source>
        ) : null}

        {renderClusters(localIndex, localVendors, "local")}
        {renderClusters(otherIndex, mappableOther, "other")}

        {activeVendor && showCoverage ? activeLocations.map((location) => {
          const label = southEdge(location);
          return (
            <Marker key={`${location.city}-${location.radiusMi}`} longitude={label.lng} latitude={label.lat} anchor="center">
              <span className="coverage-label-live">{location.city}, {location.state} · {location.radiusMi} mi</span>
            </Marker>
          );
        }) : null}

        {activeVendor && pinLocation(activeVendor.id) ? (
          <Popup
            longitude={pinLocation(activeVendor.id)!.lng}
            latitude={pinLocation(activeVendor.id)!.lat}
            closeButton={false}
            closeOnClick={false}
            offset={28}
            maxWidth="340px"
            className="vendor-live-popup"
            onClose={() => onActivate(null)}
          >
            <VendorCard vendor={activeVendor} selected={selected.has(activeVendor.id)} phaseTwo={phaseTwo} nearOfficeJobs={activeNearJobs} onSelect={() => onSelect(activeVendor.id)} onClose={() => onActivate(null)} />
          </Popup>
        ) : null}

        {cluster ? (
          <Popup longitude={cluster.position.lng} latitude={cluster.position.lat} closeButton={false} closeOnClick={false} offset={28} maxWidth="320px" className="group-live-popup" onClose={() => setCluster(null)}>
            <div className="group-popover group-popover--live" onClick={(event) => event.stopPropagation()}>
              <div className="group-popover__header"><strong>{cluster.vendors.length} {isLocal(cluster.vendors[0]?.id ?? "") ? "Local" : "Other"} subs in this area</strong><span>Same order as the list</span></div>
              <div className="group-popover__list">
                {cluster.vendors.map((vendor) => (
                  <Button variant="text" className="group-popover__item" key={vendor.id} onClick={() => { setCluster(null); onActivate(vendor); }}>
                    <span className={`group-avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
                    <span className="group-popover__copy"><strong>{vendor.name}</strong><span>{vendor.feedback.replace(" expectations", "")} · {vendor.jobs[0] || vendor.jobs[1] || vendor.jobs[2]} jobs</span></span>
                  </Button>
                ))}
              </div>
              <div className="group-popover__footer"><Button variant="jump" onClick={splitCluster}>Zoom in to split this group</Button></div>
            </div>
          </Popup>
        ) : null}

        <Marker longitude={office.lng} latitude={office.lat} anchor="center">
          <div className="office-live-shell"><span className="office-live-marker"><Icon src={mapAssets.office} /></span><span className="office-live-label">Your office</span></div>
        </Marker>
      </Map>

      <div className="map-chips">
        {mode === "other" ? (
          <div className="map-chip"><span>Showing {localVendors.length + mappableOther.length} of {localVendors.length + otherVendors.length} subs on the map</span><Button variant="jump" onClick={backLocal}>Back to Local</Button></div>
        ) : (
          <div className="map-chip"><span>{outsideOther} Other subs outside this view</span><Button variant="jump" onClick={openOther}>Zoom out</Button></div>
        )}
        <div className="map-chip"><span>{nationwideCount} nationwide subs aren’t on the map</span><Button variant="jump" onClick={onViewOther}>View in list</Button></div>
      </div>
      <div className="live-map-actions">
        <div className="phase-switch"><Checkbox checked={phaseTwo} onChange={onTogglePhaseTwo} label="Toggle Phase 2" /><span>Phase 2</span></div>
        {phaseTwo && activeVendor ? (
          <div className="map-layers">
            <span className="map-layers__label">Show</span>
            <div className="map-layer-option"><Checkbox checked={showCoverage} onChange={() => setShowCoverage((value) => !value)} label="Show coverage areas" /><span>Coverage areas</span></div>
            <div className="map-layer-option"><Checkbox checked={showJobs} onChange={() => setShowJobs((value) => !value)} label="Show completed jobs" /><span>Completed jobs</span></div>
          </div>
        ) : null}
        <div className="zoom-controls zoom-controls--live">
          <Button variant="icon" onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in"><Icon src={mapAssets.plus} /></Button>
          <Button variant="icon" onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out"><Icon src={mapAssets.minus} /></Button>
        </div>
      </div>
      <div className="map-legend">
        <span><i className="legend-office" />Your office</span>
        <span><Icon src={mapAssets.legendLocal} />Local sub</span>
        <span><Icon src={mapAssets.legendOther} />Other sub</span>
        <span><Icon src={mapAssets.legendGroup} />Group of nearby subs</span>
        {activeVendor ? <span><Icon src={mapAssets.legendCoverage} />Selected sub’s coverage areas</span> : null}
        {phaseTwo && activeVendor ? <span><Icon src={mapAssets.legendJobCompany} />Job with your company (last 3 yrs)</span> : null}
        {phaseTwo && activeVendor ? <span><Icon src={mapAssets.legendJobOther} />Job with another company</span> : null}
      </div>
    </div>
  );
}

export function MapView({ vendors, selected, onSelect, onFavorite }: { vendors: Vendor[]; selected: Set<string>; onSelect: (id: string) => void; onFavorite: (id: string) => void }) {
  const local = vendors.filter((vendor) => isLocal(vendor.id));
  const other = vendors.filter((vendor) => !isLocal(vendor.id));
  const [hovered, setHovered] = useState<string | null>(null);
  const [activeVendorId, setActiveVendorId] = useState<string | null>(null);
  const [mode, setMode] = useState<MapMode>("local");
  const [phaseTwo, setPhaseTwo] = useState(false);
  const [highlightedGroupIds, setHighlightedGroupIds] = useState<string[]>([]);
  const otherRef = useRef<HTMLDivElement>(null);
  const activeVendor = vendors.find((vendor) => vendor.id === activeVendorId) ?? null;

  const activate = (vendor: Vendor | null) => {
    setActiveVendorId(vendor?.id ?? null);
    if (vendor) setHighlightedGroupIds([]);
    if (vendor) requestAnimationFrame(() => document.querySelector(`[data-vendor-id="${vendor.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  };
  const nearOfficeJobs = (vendor: Vendor) => phaseTwo ? (completedJobs[vendor.id] ?? []).filter((job) => distanceMi(office, job) <= 50).length : 0;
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
        <div className={`section-title${mode === "other" ? " is-collapsed" : ""}`}><Icon src={mapAssets.sectionArrow} />LOCAL ({local.length})</div>
        {mode === "local" ? renderRows(local) : null}
        <div className="map-list-other" ref={otherRef}>
          <div className="section-title"><Icon src={mapAssets.sectionArrow} />OTHER ({other.length})</div>
          {renderRows(other)}
        </div>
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
        onViewOther={() => otherRef.current?.scrollIntoView({ behavior: "smooth" })}
        onMode={setMode}
        onTogglePhaseTwo={() => setPhaseTwo((value) => !value)}
        onGroupHighlight={setHighlightedGroupIds}
      />
    </div>
  );
}

export const mapToggleIcons = { list: mapAssets.list, map: mapAssets.map };
