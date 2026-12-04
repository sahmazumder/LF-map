import { useMemo, useRef, useState } from "react";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import Map, { AttributionControl, Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";
import { Button, Icon } from "./ui";
import { EXIT_FULLSCREEN_ICON, FULLSCREEN_ICON, useFullscreen } from "./fullscreen";
import { coverageArea } from "./coverageArea";
import { distanceMi, office, referenceIcon, vendorCoverage } from "./mapData";

setWorkerUrl(maplibreWorkerUrl);


/**
 * Profile coverage (proposal): where the sub says it works. Same rules as the map view: one circle per coverage
 * location (real radius, trimmed to land), the buyer's office for reference, and no map for nationwide subs.
 */
export function ProfileCoverage({ vendorId }: { vendorId: string }) {
  const locations = vendorCoverage[vendorId] ?? [];
  const areas = useMemo(() => locations.map(coverageArea), [locations]);
  const bounds = useMemo(() => {
    const points = [...areas.flatMap((area) => area.points), { lat: office.lat, lng: office.lng }];
    const lngs = points.map((point) => point.lng);
    const lats = points.map((point) => point.lat);
    return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]] as [[number, number], [number, number]];
  }, [areas]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  // Same map controls as the subcontractor map: full view button above + / −; scroll or pinch also zooms.
  const mapBox = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapRef>(null);
  const [full, toggleFull] = useFullscreen(mapBox);
  const fill = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: areas.map((area, index) => ({ ...area.fill, id: index, properties: { index } })),
  }), [areas]);
  const edge = useMemo(() => ({ type: "FeatureCollection" as const, features: areas.map((area) => area.edge) }), [areas]);

  if (!locations.length) {
    return <><span className="pf-eyebrow">COVERAGE</span><p className="pf-muted">No coverage locations set, so this sub is treated as nationwide. It isn’t shown on the map.</p></>;
  }

  return (
    <div className="pf-coverage">
      <div className="pf-group__row">
        <span className="pf-eyebrow">COVERAGE</span>
        <button type="button" className="pf-edit" aria-expanded={mapOpen} onClick={() => { setMapOpen((open) => !open); setHovered(null); }}>
          {mapOpen ? "Hide map" : "View on map"}
        </button>
      </div>
      <ul className="pf-coverage__list">
        {locations.map((location, index) => {
          const miles = Math.round(distanceMi(office, location));
          const includes = miles <= location.radiusMi;
          return (
            <li
              key={`${location.city}-${location.radiusMi}`}
              className={hovered === index ? "is-hovered" : undefined}
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="pf-coverage__dot" aria-hidden="true" />
              <span><strong>{location.city}, {location.state}</strong> · {location.radiusMi} mi</span>
              {includes ? null : <span className="pf-coverage__note">{miles.toLocaleString("en-US")} mi away</span>}
            </li>
          );
        })}
      </ul>
      {mapOpen ? <div className="pf-coverage__map" ref={mapBox}>
        <Map
          key={vendorId}
          ref={mapRef}
          mapStyle="https://tiles.openfreemap.org/styles/liberty"
          initialViewState={{ bounds, fitBoundsOptions: { padding: 32, maxZoom: 10 } }}
          dragRotate={false}
          touchPitch={false}
          attributionControl={false}
          style={{ width: "100%", height: "100%" }}
          interactiveLayerIds={["pf-coverage-fill"]}
          cursor={hovered === null ? "grab" : "pointer"}
          onMouseMove={(event) => {
            const feature = event.features?.[0];
            setHovered(feature ? Number(feature.properties?.index) : null);
          }}
          onMouseLeave={() => setHovered(null)}
        >
          <AttributionControl compact position="bottom-right" />
          <Source id="pf-coverage-fill" type="geojson" data={fill}>
            <Layer id="pf-coverage-fill" type="fill" paint={{ "fill-color": "#4051bf", "fill-opacity": ["case", ["==", ["get", "index"], hovered ?? -1], 0.2, 0.08] }} />
          </Source>
          <Source id="pf-coverage-edge" type="geojson" data={edge}>
            <Layer id="pf-coverage-line" type="line" paint={{ "line-color": "#4051bf", "line-width": 2, "line-dasharray": [3, 2] }} />
          </Source>
          {locations.map((location) => (
            <Marker key={`c-${location.city}-${location.radiusMi}`} longitude={location.lng} latitude={location.lat} anchor="center">
              <span className="pf-coverage__center" />
            </Marker>
          ))}
          <Marker longitude={office.lng} latitude={office.lat} anchor="center">
            <span className="office-live-marker" title={`${office.label}: ${office.address}`} aria-label={`${office.label}: ${office.address}`}><img className="icon" src={referenceIcon()} alt="" /></span>
          </Marker>
          {hovered !== null && locations[hovered] ? (
            <Marker longitude={areas[hovered].labelAt.lng} latitude={areas[hovered].labelAt.lat} anchor="center" style={{ zIndex: 3 }}>
              <span className="coverage-label-live">{locations[hovered].city}, {locations[hovered].state} · {locations[hovered].radiusMi} mi</span>
            </Marker>
          ) : null}
        </Map>
        <div className="live-map-actions pf-coverage__controls">
          <div className="live-map-buttons">
            <div className="zoom-controls zoom-controls--live">
              <Button variant="icon" onClick={toggleFull} aria-label={full ? "Exit full view" : "View map in full screen"} title={full ? "Exit full view" : "Full view"}><Icon src={full ? EXIT_FULLSCREEN_ICON : FULLSCREEN_ICON} /></Button>
            </div>
            <div className="zoom-controls zoom-controls--live">
              <Button variant="icon" onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in"><Icon src="/assets/3c6bc.svg" /></Button>
              <Button variant="icon" onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out"><Icon src="/assets/e9a7e.svg" /></Button>
            </div>
          </div>
        </div>
      </div> : null}
    </div>
  );
}
