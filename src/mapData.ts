export type LatLng = { lat: number; lng: number };

export type CoverageLocation = LatLng & {
  city: string;
  state: string;
  radiusMi: number;
};

export type CompletedJob = LatLng & {
  withMyCompany: boolean;
};

/**
 * The point Local and Other are measured from. The subcontractor list has no project yet, so it uses the buyer's
 * office. In a New request the project site is known, so the request's sub picker measures from the site instead.
 * (`office` is kept as the name so every rule that says "your office" follows the reference point.)
 */
export type ReferencePoint = { kind: "office" | "site"; name: string; address: string; lat: number; lng: number; label: string; phrase: string };
const OFFICE: ReferencePoint = { kind: "office", name: "Dallas office", address: "Dallas, TX", lat: 32.7767, lng: -96.797, label: "Your office", phrase: "your office" };
export const office: ReferencePoint = { ...OFFICE };

export type SitePoint = { name: string; address: string; lat: number; lng: number };
/** Measure from the project site (New request) or, with null, from the buyer's office again. */
export function setReferencePoint(site: SitePoint | null) {
  Object.assign(office, site ? { ...site, kind: "site", label: "Project site", phrase: "the project site" } : OFFICE);
}

export const OFFICE_ICON = "/assets/4c3a4.svg";
export const SITE_ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"><path fill="white" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>')}`;
export const referenceIcon = () => (office.kind === "site" ? SITE_ICON : OFFICE_ICON);

/** Prototype geocoder: known cities only (production would use the Google Maps geocoder on the address). */
const CITIES: Array<[string, string, number, number, string[]?]> = [
  ["Dallas", "TX", 32.7767, -96.797], ["Fort Worth", "TX", 32.7555, -97.3308], ["Arlington", "TX", 32.7357, -97.1081],
  ["Plano", "TX", 33.0198, -96.6989], ["Frisco", "TX", 33.1507, -96.8236], ["Irving", "TX", 32.814, -96.9489],
  ["Denton", "TX", 33.2148, -97.1331], ["Houston", "TX", 29.7604, -95.3698], ["Austin", "TX", 30.2672, -97.7431],
  ["San Antonio", "TX", 29.4241, -98.4936], ["Oklahoma City", "OK", 35.4676, -97.5164], ["Tulsa", "OK", 36.154, -95.9928],
  ["Wichita", "KS", 37.6872, -97.3301], ["Kansas City", "MO", 39.0997, -94.5786], ["Little Rock", "AR", 34.7465, -92.2896],
  ["New Orleans", "LA", 29.9511, -90.0715], ["Baton Rouge", "LA", 30.4515, -91.1871], ["Phoenix", "AZ", 33.4484, -112.074],
  ["Denver", "CO", 39.7392, -104.9903], ["Atlanta", "GA", 33.749, -84.388], ["Miami", "FL", 25.7617, -80.1918],
  ["Chicago", "IL", 41.8781, -87.6298], ["Philadelphia", "PA", 39.9526, -75.1652], ["Boston", "MA", 42.3601, -71.0589],
  ["New York", "NY", 40.7128, -74.006, ["manhattan", "brooklyn", "new york"]], ["Seattle", "WA", 47.6062, -122.3321],
  ["Portland", "OR", 45.5152, -122.6784], ["Salt Lake City", "UT", 40.7608, -111.891], ["Albuquerque", "NM", 35.0844, -106.6504],
  ["Boise", "ID", 43.615, -116.2023], ["Flagstaff", "AZ", 35.1983, -111.6513],
];
export function cityPoint(cityState: string): LatLng | null {
  const [city, state] = cityState.split(",").map((part) => part.trim().toLowerCase());
  const hit = CITIES.find(([name, st]) => name.toLowerCase() === city && (!state || st.toLowerCase() === state));
  return hit ? { lat: hit[2], lng: hit[3] } : null;
}
export function geocodeSite(text: string): SitePoint | null {
  const value = text.toLowerCase();
  const hit = [...CITIES]
    .sort((a, b) => b[0].length - a[0].length)
    .find(([name, , , , aliases]) => (aliases ?? [name.toLowerCase()]).some((alias) => value.includes(alias)));
  return hit ? { name: `${hit[0]}, ${hit[1]}`, address: text.trim(), lat: hit[2], lng: hit[3] } : null;
}
/** Sample site addresses for the Location field. */
export const SAMPLE_SITES = [
  "1600 Smith St, Houston, TX 77002",
  "500 E 4th St, Austin, TX 78701",
  "100 N Broadway Ave, Oklahoma City, OK 73102",
  "2200 Ross Ave, Dallas, TX 75201",
  "1 E Washington St, Phoenix, AZ 85004",
  "123 William Street, Manhattan, NY 10038",
];

const coverage = (city: string, state: string, lat: number, lng: number, radiusMi: number): CoverageLocation => ({
  city, state, lat, lng, radiusMi,
});

export const vendorCoverage: Record<string, CoverageLocation[]> = {
  acme: [
    coverage("Dallas", "TX", 32.81, -96.77, 60),
    coverage("Denton", "TX", 33.2148, -97.1331, 40),
    coverage("Houston", "TX", 29.7604, -95.3698, 75),
    coverage("Oklahoma City", "OK", 35.4676, -97.5164, 50),
    coverage("Austin", "TX", 30.2672, -97.7431, 45),
  ],
  pinnacle: [coverage("Dallas", "TX", 32.8045, -96.7533, 50), coverage("Phoenix", "AZ", 33.4484, -112.074, 80), coverage("Atlanta", "GA", 33.749, -84.388, 60)],
  meridian: [coverage("Grand Prairie", "TX", 32.746, -96.9978, 40)],
  cascade: [coverage("Richardson", "TX", 32.9483, -96.7299, 30)],
  ironwood: [coverage("Mesquite", "TX", 32.7668, -96.5992, 40)],
  crestline: [
    coverage("Dallas", "TX", 32.7545, -96.7733, 45),
    coverage("Miami", "FL", 25.7617, -80.1918, 40),
    coverage("Philadelphia", "PA", 39.9526, -75.1652, 55),
    coverage("Boston", "MA", 42.3601, -71.0589, 35),
  ],
  harbor: [coverage("Arlington", "TX", 32.7357, -97.1081, 45), coverage("San Antonio", "TX", 29.4241, -98.4936, 70)],
  bluepeak: [coverage("Frisco", "TX", 33.1507, -96.8236, 60), coverage("Tulsa", "OK", 36.154, -95.9928, 50), coverage("Kansas City", "MO", 39.0997, -94.5786, 70)],
  redwood: [coverage("Dallas", "TX", 32.7845, -96.8033, 40)],
  northwind: [coverage("Plano", "TX", 33.0198, -96.6989, 30)],
  foundry: [coverage("Fort Worth", "TX", 32.7555, -97.3308, 35)],
  lumen: [coverage("Dallas", "TX", 32.7645, -96.8133, 30)],
  coastal: [coverage("Dallas", "TX", 32.6745, -96.7533, 40)],
  keystone: [coverage("Dallas", "TX", 32.8245, -96.6533, 35)],
  delta: [coverage("Denton", "TX", 33.2148, -97.1331, 60)],
  vista: [coverage("Dallas", "TX", 32.7895, -96.7883, 35)],
  apex: [coverage("Garland", "TX", 32.9126, -96.6389, 35)],
  silverline: [coverage("Irving", "TX", 32.814, -96.9489, 30)],
  metro: [coverage("Carrollton", "TX", 32.9756, -96.89, 35)],
  "pacific-sound": [coverage("Garland", "TX", 32.9198, -96.6244, 35)],
  orion: [coverage("Irving", "TX", 32.8023, -96.9558, 30)],
  "golden-state": [coverage("Garland", "TX", 32.9248, -96.6444, 40)],
  "valley-tech": [coverage("Carrollton", "TX", 32.9857, -96.8986, 35)],
  echo: [coverage("Irving", "TX", 32.8223, -96.9358, 30)],
  redline: [coverage("Houston", "TX", 29.7604, -95.3698, 90), coverage("New Orleans", "LA", 29.9511, -90.0715, 60), coverage("Baton Rouge", "LA", 30.4515, -91.1871, 40)],
  sierra: [coverage("Oklahoma City", "OK", 35.4676, -97.5164, 75), coverage("Wichita", "KS", 37.6872, -97.3301, 60)],
  mesa: [coverage("Tulsa", "OK", 36.154, -95.9928, 90)],
  "pacific-rim": [coverage("Portland", "OR", 45.5152, -122.6784, 90)],
  lonestar: [coverage("Austin", "TX", 30.2672, -97.7431, 90), coverage("San Antonio", "TX", 29.4241, -98.4936, 60)],
  bayou: [coverage("New Orleans", "LA", 29.9511, -90.0715, 60)],
  westline: [coverage("San Antonio", "TX", 29.4241, -98.4936, 90)],
  granite: [coverage("Boston", "MA", 42.3601, -71.0589, 50), coverage("Portland", "ME", 43.6591, -70.2568, 50)],
  rainier: [coverage("Seattle", "WA", 47.6062, -122.3321, 60)],
  "mile-high": [coverage("Salt Lake City", "UT", 40.7608, -111.891, 80)],
  "harbor-point": [coverage("Miami", "FL", 25.7617, -80.1918, 50)],
  brightline: [coverage("Denver", "CO", 39.7392, -104.9903, 90), coverage("Cheyenne", "WY", 41.14, -104.8202, 50)],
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

/**
 * Where a sub's pin is drawn. Subs whose pins land on the exact same spot (e.g. two subs with an "Austin, TX" coverage
 * location) are spread around it by half a mile, so zooming in can always split their group. Distances still use
 * `pinLocation` (the coverage location's centre).
 */
export function pinPosition(id: string): LatLng | null {
  const location = pinLocation(id);
  if (!location) return null;
  const same = Object.keys(vendorCoverage).filter((other) => {
    const pin = pinLocation(other);
    return pin && pin.lat === location.lat && pin.lng === location.lng;
  });
  if (same.length < 2) return location;
  return offset(location, 0.5, (same.indexOf(id) * 360) / same.length);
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
    { ...offset({ lat: 34.7465, lng: -92.2896 }, 8, 40), withMyCompany: false },
  ].map((job, index) => ({ ...job, withMyCompany: index < 2 })),
};

export function southEdge(location: CoverageLocation) {
  return offset(location, location.radiusMi, 180);
}
