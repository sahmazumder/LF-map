import { useMemo, useRef, useState } from "react";
import { vendors as initialVendors, type Vendor } from "./data";
import {
  Button,
  Checkbox,
  Icon,
  SearchField,
  SegmentedControl,
  SelectField,
} from "./ui";
import { MapView, mapToggleIcons } from "./MapView";

const assets = "/assets";
const icons = {
  close: `${assets}/a145e.svg`,
  search: `${assets}/aa407.svg`,
  arrow: `${assets}/910ce.svg`,
  sectionArrow: `${assets}/1032c.svg`,
  relationship: `${assets}/c1488.svg`,
  coverage: `${assets}/bb979.svg`,
  talent: `${assets}/aa682.svg`,
  fix: `${assets}/009cd.svg`,
  time: `${assets}/c034d.svg`,
  cost: `${assets}/46d2e.svg`,
  list: `${assets}/9396f.svg`,
  map: `${assets}/36a62.svg`,
  location: `${assets}/4469e.svg`,
  people: `${assets}/42c14.svg`,
  info: `${assets}/e6858.svg`,
  favoriteOn: `${assets}/2a309.svg`,
  favoriteOff: `${assets}/f4f80.svg`,
  nationwide: `${assets}/1adb2.svg`,
  travels: `${assets}/ebcd4.svg`,
};

const filters = [
  ["Relationship", icons.relationship],
  ["Coverage", icons.coverage],
  ["Talent pool", icons.talent],
  ["First time fix", icons.fix],
  ["Time to quote", icons.time],
  ["Cost", icons.cost],
];

function JobsPill({ jobs }: { jobs: Vendor["jobs"] }) {
  return (
    <div className="jobs-pill">
      {["Me", "Office", "Company"].map((label, index) => (
        <span className="jobs-pill__item" key={label}>
          <span>{label}</span>
          <strong>{jobs[index]}</strong>
        </span>
      ))}
    </div>
  );
}

function VendorRow({
  vendor,
  selected,
  onSelect,
  onFavorite,
}: {
  vendor: Vendor;
  selected: boolean;
  onSelect: () => void;
  onFavorite: () => void;
}) {
  return (
    <article className={selected ? "vendor-row is-selected" : "vendor-row"}>
      <Checkbox
        checked={selected}
        onChange={onSelect}
        label={`Select ${vendor.name}`}
      />
      <div className="vendor-identity">
        <span className={`avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
        <div className="vendor-identity__copy">
          <div className="vendor-name">
            <span>{vendor.name}</span>
            {vendor.signal ? (
              <Icon
                className="signal"
                src={vendor.signal === "travels" ? icons.travels : icons.nationwide}
                alt={vendor.signal}
              />
            ) : null}
          </div>
          <div className="vendor-meta">
            <span><Icon src={icons.location} />{vendor.location}</span>
            <span><Icon src={icons.people} />{vendor.w2} W-2</span>
          </div>
        </div>
      </div>
      <div className="rating">
        <span className={`rating__label rating__label--${vendor.rating}`}>{vendor.feedback}</span>
        <small>{vendor.feedbackCount ? `Feedback (${vendor.feedbackCount})` : " "}</small>
      </div>
      <div className="stat jobs-stat">
        <span className="stat__label">JOBS WITH</span>
        <JobsPill jobs={vendor.jobs} />
      </div>
      <div className="stat">
        <span className="stat__label stat__label--icon">TIME TO QUOTE <Icon src={icons.info} /></span>
        <span className="stat__value">{vendor.quote}</span>
      </div>
      <div className="stat">
        <span className="stat__label">FIRST TIME FIX</span>
        <span className="stat__value">{vendor.fix}</span>
      </div>
      <Button
        className="favorite"
        variant="icon"
        aria-label={`${vendor.favorite ? "Remove" : "Add"} ${vendor.name} ${vendor.favorite ? "from" : "to"} favorites`}
        onClick={onFavorite}
      >
        <Icon src={vendor.favorite ? icons.favoriteOn : icons.favoriteOff} />
      </Button>
    </article>
  );
}

function App() {
  const [view, setView] = useState<"list" | "map">(
    () => (sessionStorage.getItem("subcontractor-view") === "map" ? "map" : "list"),
  );
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"all" | "favorites">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState(
    () => new Set(initialVendors.filter((vendor) => vendor.favorite).map((vendor) => vendor.id)),
  );
  const localRef = useRef<HTMLElement>(null);
  const otherRef = useRef<HTMLElement>(null);

  const allVendors = initialVendors.map((vendor) => ({
    ...vendor,
    favorite: favorites.has(vendor.id),
  }));

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allVendors.filter((vendor) => {
      const matchesTab = tab === "all" || vendor.favorite;
      const matchesSearch =
        !query ||
        vendor.name.toLowerCase().includes(query) ||
        vendor.location.toLowerCase().includes(query);
      return matchesTab && matchesSearch;
    });
  }, [allVendors, search, tab]);

  const local = filtered.filter((vendor) => vendor.segment === "local");
  const other = filtered.filter((vendor) => vendor.segment === "other");

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleFavorite = (id: string) => {
    setFavorites((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const changeView = (nextView: string) => {
    const normalized = nextView.toLowerCase() === "map" ? "map" : "list";
    setView(normalized);
    sessionStorage.setItem("subcontractor-view", normalized);
  };

  return (
    <main className="app-shell">
      <header className="page-header">
        <span className="page-title">Subcontractors</span>
        <Button variant="icon" aria-label="Close">
          <Icon src={icons.close} />
        </Button>
      </header>

      <section className="filters-header" aria-label="Search and tabs">
        <div className="search-row">
          <SearchField
            icon={icons.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by sub name or location"
            aria-label="Search by subcontractor name or location"
          />
          <SelectField arrow={icons.arrow} aria-label="Sort subcontractors">
            <option>Recommended</option>
          </SelectField>
        </div>
        <div className="tabs" role="tablist">
          <Button
            className={tab === "all" ? "tab is-active" : "tab"}
            role="tab"
            aria-selected={tab === "all"}
            onClick={() => setTab("all")}
          >
            All subcontractors <span className="badge">{initialVendors.length}</span>
          </Button>
          <Button
            className={tab === "favorites" ? "tab is-active" : "tab"}
            role="tab"
            aria-selected={tab === "favorites"}
            onClick={() => setTab("favorites")}
          >
            Favorites <span className="badge">{favorites.size}</span>
          </Button>
        </div>
      </section>

      <section className="content">
        <div className="content-top">
          <div className="filter-bar">
            {filters.map(([label, icon]) => (
              <Button variant="chip" key={label}>
                <Icon src={icon} />
                <span>{label}:</span> <strong>Any</strong>
              </Button>
            ))}
          </div>
          <SegmentedControl
            items={[
              { label: "List", icon: mapToggleIcons.list, active: view === "list" },
              { label: "Map", icon: mapToggleIcons.map, active: view === "map" },
            ]}
            onChange={changeView}
          />
          <div className="results-row">
            <span>
              Showing {filtered.length} of {initialVendors.length} subcontractors · {selected.size} selected
            </span>
            <div className="jump-links">
              <Button variant="jump" onClick={() => localRef.current?.scrollIntoView({ behavior: "smooth" })}>
                Local ({local.length})
              </Button>
              <Button variant="jump" onClick={() => otherRef.current?.scrollIntoView({ behavior: "smooth" })}>
                Other ({other.length})
              </Button>
            </div>
          </div>
        </div>

        {view === "map" ? (
          <MapView
            vendors={filtered}
            selected={selected}
            onSelect={toggleSelected}
            onFavorite={toggleFavorite}
          />
        ) : (
          <>
            <section className="vendor-section" ref={localRef}>
              <div className="section-title"><Icon src={icons.sectionArrow} />LOCAL ({local.length})</div>
              <div className="vendor-list">
                {local.map((vendor) => (
                  <VendorRow
                    key={vendor.id}
                    vendor={vendor}
                    selected={selected.has(vendor.id)}
                    onSelect={() => toggleSelected(vendor.id)}
                    onFavorite={() => toggleFavorite(vendor.id)}
                  />
                ))}
              </div>
            </section>

            <section className="vendor-section" ref={otherRef}>
              <div className="section-title"><Icon src={icons.sectionArrow} />OTHER ({other.length})</div>
              <div className="vendor-list">
                {other.map((vendor) => (
                  <VendorRow
                    key={vendor.id}
                    vendor={vendor}
                    selected={selected.has(vendor.id)}
                    onSelect={() => toggleSelected(vendor.id)}
                    onFavorite={() => toggleFavorite(vendor.id)}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </section>

      <footer className="action-bar">
        <Button>Cancel</Button>
        <Button variant="primary" disabled={selected.size === 0}>
          Create Request
        </Button>
      </footer>
    </main>
  );
}

export default App;
