import circle from "@turf/circle";
import usOutline from "./usOutline.json";
import type { CoverageLocation, LatLng } from "./mapData";

type Pt = [number, number];
const LAND = (usOutline as number[][][]).map((ring) => {
  const points = ring as Pt[];
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return { points, box: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)] };
});

function insideRing(point: Pt, ring: Pt[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > point[1]) !== (yj > point[1]) && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Sutherland–Hodgman: clip any land ring by the coverage circle (convex, so this is exact). */
function clipToCircle(subject: Pt[], clip: Pt[], center: Pt) {
  const side = (a: Pt, b: Pt, p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  let output = subject;
  for (let i = 0; i < clip.length - 1 && output.length; i++) {
    const a = clip[i];
    const b = clip[i + 1];
    const inward = Math.sign(side(a, b, center));
    const isIn = (p: Pt) => side(a, b, p) * inward >= 0;
    const cross = (p: Pt, q: Pt): Pt => {
      const sp = side(a, b, p);
      const t = sp / (sp - side(a, b, q));
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const input = output;
    output = [];
    for (let k = 0; k < input.length; k++) {
      const current = input[k];
      const previous = input[(k + input.length - 1) % input.length];
      if (isIn(current)) {
        if (!isIn(previous)) output.push(cross(previous, current));
        output.push(current);
      } else if (isIn(previous)) output.push(cross(previous, current));
    }
  }
  return output;
}

/**
 * A coverage location drawn on the map: the true geodesic circle (radius in miles around the real coordinates),
 * trimmed to US land so it never covers ocean, lakes beyond the coast, or Mexico and Canada.
 * `fill` is the land inside the radius; `edge` is only the parts of the circle that run over land;
 * `labelAt` is the southernmost point of the circle that is on land.
 */
export function coverageArea(location: CoverageLocation) {
  const ring = circle([location.lng, location.lat], location.radiusMi, { units: "miles", steps: 128 }).geometry.coordinates[0] as Pt[];
  const lngs = ring.map((p) => p[0]);
  const lats = ring.map((p) => p[1]);
  const [w, s, e, n] = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
  const nearby = LAND.filter(({ box }) => box[0] <= e && box[2] >= w && box[1] <= n && box[3] >= s).map(({ points }) => points);
  const center: Pt = [location.lng, location.lat];

  const pieces = nearby
    .map((land) => clipToCircle(land.slice(0, -1), ring, center))
    .filter((piece) => piece.length >= 3)
    .map((piece) => [[...piece, piece[0]]]);

  const onLand = ring.map((point) => nearby.some((land) => insideRing(point, land)));
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  ring.forEach((point, i) => {
    if (onLand[i]) run.push(point);
    else if (run.length) { if (run.length > 1) runs.push(run); run = []; }
  });
  if (run.length > 1) {
    // The ring closes on itself: join the last run onto the first when both touch the seam.
    if (onLand[0] && runs.length && runs[0][0] === ring[0]) runs[0] = [...run, ...runs[0].slice(1)];
    else runs.push(run);
  }

  const landEdge = ring.filter((_, i) => onLand[i]);
  const south = landEdge.length ? landEdge.reduce((low, point) => (point[1] < low[1] ? point : low)) : ring.reduce((low, point) => (point[1] < low[1] ? point : low));
  const labelAt: LatLng = { lng: south[0], lat: south[1] };

  return {
    fill: { type: "Feature" as const, properties: {}, geometry: { type: "MultiPolygon" as const, coordinates: pieces.length ? pieces : [[ring]] } },
    edge: { type: "Feature" as const, properties: {}, geometry: { type: "MultiLineString" as const, coordinates: runs } },
    labelAt,
    points: (pieces.length ? pieces.flat(2) : ring).map(([lng, lat]) => ({ lng, lat })),
  };
}
