export type LatLng = { lat: number; lng: number };

export type CoverageLocation = LatLng & {
  city: string;
  state: string;
  radiusMi: number;
};

export type CompletedJob = LatLng & {
  withMyCompany: boolean;
};

export const office = {
  name: "Los Angeles office",
  address: "Los Angeles, CA",
  lat: 34.0522,
  lng: -118.2437,
};

const coverage = (city: string, state: string, lat: number, lng: number, radiusMi: number): CoverageLocation => ({
  city, state, lat, lng, radiusMi,
});

export const vendorCoverage: Record<string, CoverageLocation[]> = {
  acme: [coverage("Los Angeles", "CA", 34.0522, -118.2437, 60), coverage("Riverside", "CA", 33.9533, -117.3962, 40)],
  pinnacle: [coverage("Los Angeles", "CA", 34.08, -118.2, 50)],
  meridian: [coverage("Santa Monica", "CA", 34.0195, -118.4912, 40)],
  cascade: [coverage("Glendale", "CA", 34.1425, -118.2551, 30)],
  ironwood: [coverage("Torrance", "CA", 33.8358, -118.3406, 40)],
  crestline: [coverage("Los Angeles", "CA", 34.03, -118.22, 45)],
  harbor: [coverage("Anaheim", "CA", 33.8366, -117.9143, 45)],
  bluepeak: [coverage("Irvine", "CA", 33.6846, -117.8265, 60)],
  redwood: [coverage("Los Angeles", "CA", 34.06, -118.25, 40)],
  northwind: [coverage("Burbank", "CA", 34.1808, -118.309, 30)],
  foundry: [coverage("Long Beach", "CA", 33.7701, -118.1937, 35)],
  lumen: [coverage("Los Angeles", "CA", 34.04, -118.26, 30)],
  coastal: [coverage("Los Angeles", "CA", 33.95, -118.2, 40)],
  keystone: [coverage("Los Angeles", "CA", 34.1, -118.1, 35)],
  delta: [coverage("Riverside", "CA", 33.9533, -117.3962, 60)],
  vista: [coverage("Los Angeles", "CA", 34.065, -118.235, 35)],
  apex: [coverage("Pasadena", "CA", 34.1478, -118.1445, 35)],
  silverline: [coverage("Inglewood", "CA", 33.9617, -118.3531, 30)],
  metro: [coverage("Van Nuys", "CA", 34.1899, -118.4514, 35)],
  "pacific-sound": [coverage("Pasadena", "CA", 34.155, -118.13, 35)],
  orion: [coverage("Inglewood", "CA", 33.95, -118.36, 30)],
  "golden-state": [coverage("Pasadena", "CA", 34.16, -118.15, 40)],
  "valley-tech": [coverage("Van Nuys", "CA", 34.2, -118.46, 35)],
  echo: [coverage("Inglewood", "CA", 33.97, -118.34, 30)],
  redline: [coverage("San Diego", "CA", 32.7157, -117.1611, 90)],
  sierra: [coverage("Fresno", "CA", 36.7378, -119.7871, 75)],
  mesa: [coverage("Tucson", "AZ", 32.2226, -110.9747, 90)],
  "pacific-rim": [coverage("Portland", "OR", 45.5152, -122.6784, 90)],
  lonestar: [coverage("Austin", "TX", 30.2672, -97.7431, 90)],
  bayou: [coverage("New Orleans", "LA", 29.9511, -90.0715, 60)],
  westline: [coverage("Las Vegas", "NV", 36.1699, -115.1398, 90)],
  granite: [coverage("Boston", "MA", 42.3601, -71.0589, 50)],
  rainier: [coverage("Seattle", "WA", 47.6062, -122.3321, 60)],
  "mile-high": [coverage("Salt Lake City", "UT", 40.7608, -111.891, 80)],
  "harbor-point": [coverage("Miami", "FL", 25.7617, -80.1918, 50)],
  brightline: [coverage("Denver", "CO", 39.7392, -104.9903, 90)],
  "desert-wave": [coverage("Albuquerque", "NM", 35.0844, -106.6504, 75)],
  "mountain-view": [coverage("Boise", "ID", 43.615, -116.2023, 70)],
  "copper-state": [coverage("Flagstaff", "AZ", 35.1983, -111.6513, 65)],
  summit: [],
  "great-lakes": [],
  peachtree: [],
};

const EARTH_RADIUS_MI = 3958.8;

export function distanceMi(a: LatLng, b: LatLng) {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(value));
}

export function pinLocation(id: string) {
  const locations = vendorCoverage[id] ?? [];
  if (!locations.length) return null;
  const containing = locations.filter((location) => distanceMi(office, location) <= location.radiusMi);
  const candidates = containing.length ? containing : locations;
  return candidates.reduce((nearest, location) => (
    distanceMi(office, location) < distanceMi(office, nearest) ? location : nearest
  ));
}

export function isLocal(id: string) {
  return (vendorCoverage[id] ?? []).some((location) => distanceMi(office, location) <= location.radiusMi);
}

function offset(origin: LatLng, distance: number, bearing: number): LatLng {
  const angular = distance / EARTH_RADIUS_MI;
  const heading = bearing * Math.PI / 180;
  const lat1 = origin.lat * Math.PI / 180;
  const lng1 = origin.lng * Math.PI / 180;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(heading));
  const lng2 = lng1 + Math.atan2(Math.sin(heading) * Math.sin(angular) * Math.cos(lat1), Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: lat2 * 180 / Math.PI, lng: lng2 * 180 / Math.PI };
}

function ring(origin: LatLng, count: number, minDistance: number, maxDistance: number, start: number, companyOffset = 0) {
  return Array.from({ length: count }, (_, index): CompletedJob => ({
    ...offset(origin, minDistance + ((index * 7) % Math.max(1, maxDistance - minDistance)), start + index * (360 / count)),
    withMyCompany: index + companyOffset < 9,
  }));
}

export const completedJobs: Record<string, CompletedJob[]> = {
  acme: [
    ...ring(office, 30, 3, 38, 8),
    ...ring(office, 8, 42, 58, 25, 30),
    ...ring(vendorCoverage.acme[1], 8, 5, 34, 12, 38),
    { ...offset(office, 78, 285), withMyCompany: false },
    { ...offset(office, 92, 45), withMyCompany: false },
    { ...offset(office, 110, 190), withMyCompany: false },
  ],
  westline: [
    ...ring(vendorCoverage.westline[0], 7, 5, 70, 10),
    ...ring(office, 11, 4, 48, 18, 7),
    ...ring(vendorCoverage.redline[0], 2, 5, 20, 20, 18),
    { ...offset({ lat: 33.4484, lng: -112.074 }, 8, 40), withMyCompany: false },
  ].map((job, index) => ({ ...job, withMyCompany: index < 2 })),
};

export function southEdge(location: CoverageLocation) {
  return offset(location, location.radiusMi, 180);
}
