export type Vendor = {
  id: string;
  segment: "local" | "other";
  name: string;
  initials: string;
  avatar: string;
  location: string;
  w2: number;
  feedback: string;
  feedbackCount: number;
  rating: "great" | "exceeds" | "meets" | "below" | "poor" | "none";
  jobs: [number, number, number];
  quote: string;
  fix: string;
  favorite: boolean;
  signal?: "nationwide" | "travels";
};

export const vendors: Vendor[] = [
  { id: "acme", segment: "local", name: "Acme Corp", initials: "AC", avatar: "green", location: "Los Angeles, CA · 4 mi", w2: 20, feedback: "Far exceeds expectations", feedbackCount: 18, rating: "great", jobs: [5, 4, 9], quote: "10 hr", fix: "89%", favorite: true },
  { id: "pinnacle", segment: "local", name: "Pinnacle Installations", initials: "PI", avatar: "blue", location: "Los Angeles, CA · 9 mi", w2: 16, feedback: "Exceeds expectations", feedbackCount: 14, rating: "exceeds", jobs: [3, 5, 6], quote: "14 hr", fix: "93%", favorite: true },
  { id: "meridian", segment: "local", name: "Meridian AV Group", initials: "MA", avatar: "green", location: "Santa Monica, CA · 15 mi", w2: 14, feedback: "Exceeds expectations", feedbackCount: 11, rating: "exceeds", jobs: [2, 1, 3], quote: "8 hr", fix: "92%", favorite: false },
  { id: "cascade", segment: "local", name: "Cascade Technical", initials: "CT", avatar: "blue", location: "Glendale, CA · 11 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 7, rating: "meets", jobs: [1, 0, 2], quote: "9 hr", fix: "88%", favorite: false },
  { id: "ironwood", segment: "local", name: "Ironwood Systems", initials: "IS", avatar: "orange", location: "Torrance, CA · 19 mi", w2: 13, feedback: "Exceeds expectations", feedbackCount: 9, rating: "exceeds", jobs: [0, 2, 0], quote: "6 hr", fix: "93%", favorite: false },
  { id: "crestline", segment: "local", name: "Crestline Technologies", initials: "CT", avatar: "orange", location: "Los Angeles, CA · 14 mi", w2: 11, feedback: "Meets expectations", feedbackCount: 10, rating: "meets", jobs: [0, 1, 3], quote: "7 hr", fix: "100%", favorite: true },
  { id: "harbor", segment: "local", name: "Harbor Tech Partners", initials: "HT", avatar: "purple", location: "Anaheim, CA · 26 mi", w2: 11, feedback: "Below expectations", feedbackCount: 6, rating: "below", jobs: [0, 0, 6], quote: "16 hr", fix: "83%", favorite: true },
  { id: "bluepeak", segment: "local", name: "Bluepeak AV", initials: "BA", avatar: "purple", location: "Irvine, CA · 38 mi", w2: 17, feedback: "Exceeds expectations", feedbackCount: 13, rating: "exceeds", jobs: [0, 0, 5], quote: "11 hr", fix: "90%", favorite: false },
  { id: "redwood", segment: "local", name: "Redwood AV Solutions", initials: "RA", avatar: "rust", location: "Los Angeles, CA · 7 mi", w2: 15, feedback: "Exceeds expectations", feedbackCount: 12, rating: "exceeds", jobs: [0, 0, 2], quote: "5 hr", fix: "94%", favorite: false },
  { id: "northwind", segment: "local", name: "Northwind AV Services", initials: "NA", avatar: "purple", location: "Burbank, CA · 12 mi", w2: 11, feedback: "Below expectations", feedbackCount: 12, rating: "below", jobs: [0, 0, 2], quote: "4 hr", fix: "83%", favorite: true },
  { id: "foundry", segment: "local", name: "Foundry AV Services", initials: "FA", avatar: "teal-dark", location: "Long Beach, CA · 22 mi", w2: 10, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 1], quote: "12 hr", fix: "85%", favorite: false },
  { id: "lumen", segment: "local", name: "Lumen Systems", initials: "LS", avatar: "purple", location: "Los Angeles, CA · 12 mi", w2: 8, feedback: "Exceeds expectations", feedbackCount: 9, rating: "exceeds", jobs: [0, 0, 0], quote: "7 hr", fix: "91%", favorite: false },
  { id: "coastal", segment: "local", name: "Coastal Low Voltage Co.", initials: "CL", avatar: "teal-dark", location: "Los Angeles, CA · 21 mi", w2: 12, feedback: "Meets expectations", feedbackCount: 6, rating: "meets", jobs: [0, 0, 0], quote: "5 hr", fix: "90%", favorite: false },
  { id: "keystone", segment: "local", name: "Keystone Systems Group", initials: "KS", avatar: "teal", location: "Los Angeles, CA · 18 mi", w2: 14, feedback: "No feedback", feedbackCount: 0, rating: "none", jobs: [0, 0, 0], quote: "—", fix: "—", favorite: false },
  { id: "delta", segment: "local", name: "Delta Low Voltage", initials: "DL", avatar: "red", location: "Riverside, CA · 45 mi", w2: 7, feedback: "Below expectations", feedbackCount: 4, rating: "below", jobs: [0, 0, 0], quote: "18 hr", fix: "76%", favorite: false },
  { id: "vista", segment: "local", name: "Vista Signal Co.", initials: "VS", avatar: "green-dark", location: "Los Angeles, CA · 6 mi", w2: 6, feedback: "Meets expectations", feedbackCount: 0, rating: "meets", jobs: [0, 0, 0], quote: "—", fix: "—", favorite: false },
  { id: "apex", segment: "local", name: "Apex Signal Works", initials: "AS", avatar: "blue", location: "Pasadena, CA · 13 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 4, rating: "meets", jobs: [0, 0, 1], quote: "9 hr", fix: "88%", favorite: false },
  { id: "silverline", segment: "local", name: "Silverline Integration", initials: "SI", avatar: "teal", location: "Inglewood, CA · 11 mi", w2: 12, feedback: "Exceeds expectations", feedbackCount: 8, rating: "exceeds", jobs: [0, 1, 2], quote: "8 hr", fix: "92%", favorite: false },
  { id: "metro", segment: "local", name: "Metro AV Partners", initials: "MP", avatar: "purple", location: "Van Nuys, CA · 19 mi", w2: 8, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 1], quote: "13 hr", fix: "86%", favorite: false },
  { id: "pacific-sound", segment: "local", name: "Pacific Sound Systems", initials: "PS", avatar: "blue", location: "Pasadena, CA · 15 mi", w2: 10, feedback: "Exceeds expectations", feedbackCount: 6, rating: "exceeds", jobs: [0, 0, 2], quote: "10 hr", fix: "90%", favorite: false },
  { id: "orion", segment: "local", name: "Orion Cabling", initials: "OC", avatar: "orange", location: "Inglewood, CA · 10 mi", w2: 7, feedback: "Meets expectations", feedbackCount: 3, rating: "meets", jobs: [0, 0, 0], quote: "15 hr", fix: "82%", favorite: false },
  { id: "golden-state", segment: "local", name: "Golden State AV", initials: "GS", avatar: "green", location: "Pasadena, CA · 17 mi", w2: 13, feedback: "Exceeds expectations", feedbackCount: 9, rating: "exceeds", jobs: [0, 1, 3], quote: "7 hr", fix: "94%", favorite: false },
  { id: "valley-tech", segment: "local", name: "Valley Technical", initials: "VT", avatar: "teal-dark", location: "Van Nuys, CA · 20 mi", w2: 8, feedback: "Meets expectations", feedbackCount: 4, rating: "meets", jobs: [0, 0, 1], quote: "11 hr", fix: "87%", favorite: false },
  { id: "echo", segment: "local", name: "Echo Systems", initials: "ES", avatar: "red", location: "Inglewood, CA · 12 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 1], quote: "10 hr", fix: "89%", favorite: false },
  { id: "redline", segment: "other", name: "Redline Networks", initials: "RN", avatar: "blue", location: "San Diego, CA · 120 mi", w2: 16, feedback: "Exceeds expectations", feedbackCount: 10, rating: "exceeds", jobs: [0, 1, 2], quote: "13 hr", fix: "90%", favorite: false, signal: "travels" },
  { id: "sierra", segment: "other", name: "Sierra Crest AV", initials: "SC", avatar: "green", location: "Fresno, CA · 218 mi", w2: 11, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 1], quote: "15 hr", fix: "86%", favorite: false, signal: "travels" },
  { id: "mesa", segment: "other", name: "Mesa Integration", initials: "MI", avatar: "orange", location: "Tucson, AZ · 484 mi", w2: 12, feedback: "Meets expectations", feedbackCount: 6, rating: "meets", jobs: [0, 0, 0], quote: "17 hr", fix: "84%", favorite: false, signal: "travels" },
  { id: "pacific-rim", segment: "other", name: "Pacific Rim Technical", initials: "PR", avatar: "teal-dark", location: "Portland, OR · 960 mi", w2: 15, feedback: "Exceeds expectations", feedbackCount: 8, rating: "exceeds", jobs: [0, 0, 0], quote: "14 hr", fix: "91%", favorite: false, signal: "travels" },
  { id: "lonestar", segment: "other", name: "Lonestar AV", initials: "LA", avatar: "rust", location: "Austin, TX · 1,377 mi", w2: 19, feedback: "Meets expectations", feedbackCount: 9, rating: "meets", jobs: [0, 0, 0], quote: "18 hr", fix: "85%", favorite: false, signal: "travels" },
  { id: "bayou", segment: "other", name: "Bayou Technical", initials: "BT", avatar: "purple", location: "New Orleans, LA · 1,670 mi", w2: 10, feedback: "Meets expectations", feedbackCount: 4, rating: "meets", jobs: [0, 0, 0], quote: "20 hr", fix: "82%", favorite: false, signal: "travels" },
  { id: "westline", segment: "other", name: "Westline AV Partners", initials: "WA", avatar: "red", location: "Las Vegas, NV · 272 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 7, rating: "meets", jobs: [0, 0, 0], quote: "11 hr", fix: "88%", favorite: false, signal: "travels" },
  { id: "granite", segment: "other", name: "Granite State AV", initials: "GS", avatar: "teal", location: "Boston, MA · 2,597 mi", w2: 13, feedback: "Exceeds expectations", feedbackCount: 7, rating: "exceeds", jobs: [0, 0, 0], quote: "19 hr", fix: "90%", favorite: false, signal: "travels" },
  { id: "rainier", segment: "other", name: "Rainier Systems", initials: "RS", avatar: "blue", location: "Seattle, WA · 959 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 3, rating: "meets", jobs: [0, 0, 0], quote: "16 hr", fix: "86%", favorite: false, signal: "travels" },
  { id: "mile-high", segment: "other", name: "Mile High Low Voltage", initials: "MH", avatar: "red", location: "Salt Lake City, UT · 590 mi", w2: 6, feedback: "Below expectations", feedbackCount: 3, rating: "below", jobs: [0, 0, 0], quote: "21 hr", fix: "78%", favorite: false, signal: "travels" },
  { id: "harbor-point", segment: "other", name: "Harbor Point AV", initials: "HP", avatar: "teal-dark", location: "Miami, FL · 2,337 mi", w2: 12, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 0], quote: "18 hr", fix: "84%", favorite: false, signal: "travels" },
  { id: "brightline", segment: "other", name: "Brightline Integration", initials: "BI", avatar: "blue", location: "Denver, CO · 1,015 mi", w2: 14, feedback: "Far below expectations", feedbackCount: 9, rating: "poor", jobs: [0, 0, 0], quote: "25 hr", fix: "33%", favorite: true, signal: "travels" },
  { id: "desert-wave", segment: "other", name: "Desert Wave AV", initials: "DW", avatar: "orange", location: "Albuquerque, NM · 789 mi", w2: 9, feedback: "Meets expectations", feedbackCount: 4, rating: "meets", jobs: [0, 0, 0], quote: "17 hr", fix: "83%", favorite: false, signal: "travels" },
  { id: "mountain-view", segment: "other", name: "Mountain View Systems", initials: "MV", avatar: "green", location: "Boise, ID · 832 mi", w2: 11, feedback: "Exceeds expectations", feedbackCount: 6, rating: "exceeds", jobs: [0, 0, 0], quote: "15 hr", fix: "89%", favorite: false, signal: "travels" },
  { id: "copper-state", segment: "other", name: "Copper State Integration", initials: "CS", avatar: "rust", location: "Flagstaff, AZ · 465 mi", w2: 8, feedback: "Meets expectations", feedbackCount: 5, rating: "meets", jobs: [0, 0, 0], quote: "16 hr", fix: "85%", favorite: false, signal: "travels" },
  { id: "summit", segment: "other", name: "Summit AV Group", initials: "SA", avatar: "blue", location: "Phoenix, AZ · 357 mi", w2: 38, feedback: "Exceeds expectations", feedbackCount: 15, rating: "exceeds", jobs: [0, 1, 2], quote: "12 hr", fix: "91%", favorite: true, signal: "nationwide" },
  { id: "great-lakes", segment: "other", name: "Great Lakes Systems", initials: "GL", avatar: "teal", location: "Chicago, IL · 1,745 mi", w2: 22, feedback: "Meets expectations", feedbackCount: 6, rating: "meets", jobs: [0, 0, 0], quote: "19 hr", fix: "84%", favorite: false, signal: "nationwide" },
  { id: "peachtree", segment: "other", name: "Peachtree Installations", initials: "PT", avatar: "purple", location: "Atlanta, GA · 1,946 mi", w2: 8, feedback: "Meets expectations", feedbackCount: 4, rating: "meets", jobs: [0, 0, 0], quote: "20 hr", fix: "82%", favorite: false, signal: "nationwide" },
];
