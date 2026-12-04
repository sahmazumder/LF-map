import { distanceMi, type CompletedJob, type CoverageLocation, type LatLng } from "./mapData";

/**
 * Served area = where a sub actually completed jobs, next to the coverage it claims.
 * Each job counts toward its nearest coverage location (if within its radius + 50 mi); overlapping locations share one
 * region. Per region we keep the nearest 90% of its jobs
 * (so one far-off job can't stretch the shape) and draw their outline (convex hull).
 * `reachMi` is the distance that covers 80% of that region's jobs, measured from its busiest location: the one number the card shows.
 */
export type ServedArea = {
  location: CoverageLocation;
  jobs: number;
  reachMi: number;
  outline: LatLng[];
  labelAt: LatLng;
};

const MIN_JOBS = 5;
const KEEP_SHARE = 0.9;
const REACH_SHARE = 0.8;
const FAR_BEYOND_MI = 50;

function hull(points: LatLng[]): LatLng[] {
  const sorted = [...points].sort((a, b) => a.lng - b.lng || a.lat - b.lat);
  const cross = (o: LatLng, a: LatLng, b: LatLng) => (a.lng - o.lng) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lng - o.lng);
  const half = (list: LatLng[]) => list.reduce<LatLng[]>((out, p) => {
    while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
    out.push(p);
    return out;
  }, []);
  const lower = half(sorted);
  const upper = half([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function servedAreas(jobs: CompletedJob[], locations: CoverageLocation[]): ServedArea[] {
  if (!locations.length) return [];
  // Overlapping coverage locations (e.g. Dallas + Denton) form one region, so they get one served area, not two shapes on top of each other.
  const region = locations.map((_, index) => index);
  const root = (i: number): number => (region[i] === i ? i : (region[i] = root(region[i])));
  locations.forEach((a, i) => locations.forEach((b, j) => {
    if (j > i && distanceMi(a, b) < a.radiusMi + b.radiusMi) region[root(j)] = root(i);
  }));
  const groups = new Map<number, { jobs: CompletedJob[]; byLocation: Map<number, number> }>();
  for (const job of jobs) {
    const nearest = locations.reduce((best, location, index) => (distanceMi(job, location) < distanceMi(job, locations[best]) ? index : best), 0);
    // Jobs far from every coverage location (e.g. travel jobs) aren't part of any served area; the card counts them as "outside".
    if (distanceMi(job, locations[nearest]) > locations[nearest].radiusMi + FAR_BEYOND_MI) continue;
    const group = groups.get(root(nearest)) ?? { jobs: [] as CompletedJob[], byLocation: new Map<number, number>() };
    group.jobs.push(job);
    group.byLocation.set(nearest, (group.byLocation.get(nearest) ?? 0) + 1);
    groups.set(root(nearest), group);
  }
  const areas: ServedArea[] = [];
  for (const group of groups.values()) {
    if (group.jobs.length < MIN_JOBS) continue;
    // Measure the region from its busiest coverage location.
    const location = locations[[...group.byLocation].sort((a, b) => b[1] - a[1])[0][0]];
    const byDistance = [...group.jobs].sort((a, b) => distanceMi(a, location) - distanceMi(b, location));
    const outline = hull(byDistance.slice(0, Math.ceil(group.jobs.length * KEEP_SHARE)));
    if (outline.length < 3) continue;
    const reach = distanceMi(byDistance[Math.ceil(group.jobs.length * REACH_SHARE) - 1], location);
    const labelAt = outline.reduce((top, p) => (p.lat > top.lat ? p : top));
    areas.push({ location, jobs: group.jobs.length, reachMi: Math.round(reach), outline, labelAt });
  }
  return areas;
}
