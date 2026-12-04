import { useCallback, useMemo, useRef, useState } from "react";
import { vendors as baseVendors, type Vendor } from "./data";
import { cityPoint, distanceMi, isLocal, office, pinLocation } from "./mapData";

/**
 * In a New request, Local and Other are measured from the project site: Local = a coverage area that includes the site.
 * Each row's location becomes the sub's coverage location nearest the site and its distance from the site.
 */
function placeForSite(vendor: Vendor): Vendor {
  if (office.kind !== "site") return vendor;
  const miles = (value: number) => `${Math.round(value).toLocaleString("en-US")} mi`;
  const pin = pinLocation(vendor.id);
  if (pin) return { ...vendor, segment: isLocal(vendor.id) ? "local" : "other", location: `${pin.city}, ${pin.state} · ${miles(distanceMi(office, pin))}` };
  const city = vendor.location.split(" · ")[0];
  const point = cityPoint(city);
  return { ...vendor, segment: "other", location: point ? `${city} · ${miles(distanceMi(office, point))}` : city };
}
import {
  Button,
  Checkbox,
  Icon,

  SegmentedControl,
} from "./ui";
import { MapView, mapToggleIcons } from "./MapView";
import { ProfilePanel } from "./Profile";
import { BatchFooter, useBatches } from "./batches";
import { SortMenu, sortVendors, type SortKey } from "./Sort";
import { SignalBadge } from "./Signal";
import { SearchBox, matchesSearch, searchKey, searchLabel, type AppliedSearch } from "./Search";
import { FilterBar, NO_FILTERS, hasFilters, matchesFilters, type Filters } from "./Filters";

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
  onProfile,
}: {
  vendor: Vendor;
  selected: boolean;
  onSelect: () => void;
  onFavorite: () => void;
  onProfile: () => void;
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
            <button type="button" className="vendor-name__link" onClick={onProfile}>{vendor.name}</button>
            <SignalBadge vendor={vendor} />
          </div>
          <div className="vendor-meta">
            <span><Icon src={icons.location} />{vendor.location}</span>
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
        <span className="stat__label">W-2 TECHS</span>
        <span className="stat__value">{vendor.w2}</span>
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

type AppProps = {
  onClose?: () => void;
  /** Drawer use (New request step 2): title, preselected subs and the submit button. */
  title?: string;
  initialSelected?: string[];
  submitLabel?: string;
  onSubmit?: (ids: string[]) => void;
  /** New request: the Location typed in step 1, when it couldn't be placed on the map (Local then uses your office). */
  unplacedSite?: string;
};

function App({ onClose, title = "Subcontractors", initialSelected = [], submitLabel = "Create Request", onSubmit, unplacedSite }: AppProps) {
  const initialVendors = useMemo(() => baseVendors.map(placeForSite), []);
  const [view, setView] = useState<"list" | "map">(
    () => (sessionStorage.getItem("subcontractor-view") === "map" ? "map" : "list"),
  );
  const [search, setSearch] = useState<AppliedSearch | null>(null);
  const [tab, setTab] = useState<"all" | "favorites">("all");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<SortKey>("recommended");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelected));
  const [favorites, setFavorites] = useState(
    () => new Set(initialVendors.filter((vendor) => vendor.favorite).map((vendor) => vendor.id)),
  );
  const [profileId, setProfileId] = useState<string | null>(null);
  const localRef = useRef<HTMLElement>(null);
  const otherRef = useRef<HTMLElement>(null);

  const allVendors = useMemo(() => initialVendors.map((vendor) => ({
    ...vendor,
    favorite: favorites.has(vendor.id),
  })), [favorites]);

  const filtered = useMemo(() => {
    return allVendors.filter((vendor) => {
      const matchesTab = tab === "all" || vendor.favorite;
      return matchesTab && matchesSearch(vendor, search) && matchesFilters(vendor, filters);
    });
  }, [allVendors, search, tab, filters]);
  const tabTotal = tab === "all" ? allVendors.length : allVendors.filter((vendor) => vendor.favorite).length;

  // Sorting orders subs inside each segment; Local stays above Other.
  const local = useMemo(() => sortVendors(filtered.filter((vendor) => vendor.segment === "local"), sort), [filtered, sort]);
  const other = useMemo(() => sortVendors(filtered.filter((vendor) => vendor.segment === "other"), sort), [filtered, sort]);
  // Recommended keeps Local and Other apart; any other sort is one combined list in that order.
  const segmented = sort === "recommended";
  const allSorted = useMemo(() => sortVendors(filtered, sort), [filtered, sort]);
  const mapVendors = useMemo(() => segmented ? [...local, ...other] : allSorted, [segmented, local, other, allSorted]);
  // List view: each segment shows 10, then loads 10 more as you scroll; search or tab changes start over.
  const resetKey = `${searchKey(search)}|${tab}|${view}|${JSON.stringify(filters)}|${sort}`;
  const localBatch = useBatches(local.length, resetKey);
  const otherBatch = useBatches(other.length, resetKey);
  const allBatch = useBatches(allSorted.length, resetKey);
  const [mapShown, setMapShown] = useState(0);
  // List view: LOCAL and OTHER collapse and expand from their headers.
  const [collapsed, setCollapsed] = useState({ local: false, other: false });
  const toggleSection = (section: "local" | "other") => setCollapsed((current) => ({ ...current, [section]: !current[section] }));
  const jumpTo = (section: "local" | "other") => {
    setCollapsed((current) => ({ ...current, [section]: false }));
    requestAnimationFrame(() => (section === "local" ? localRef : otherRef).current?.scrollIntoView({ behavior: "smooth" }));
  };
  const shownCount = filtered.length === 0 ? 0 : view === "map" ? mapShown : segmented ? localBatch.shown + otherBatch.shown : allBatch.shown;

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

  const profileVendor = allVendors.find((vendor) => vendor.id === profileId) ?? null;
  const closeProfile = useCallback(() => setProfileId(null), []);

  const changeView = (nextView: string) => {
    const normalized = nextView.toLowerCase() === "map" ? "map" : "list";
    setView(normalized);
    sessionStorage.setItem("subcontractor-view", normalized);
  };

  return (
    <main className={view === "map" ? "app-shell app-shell--map" : "app-shell"}>
      <header className="page-header">
        <span className="page-title">{title}</span>
        <Button variant="icon" aria-label="Close" onClick={onClose}>
          <Icon src={icons.close} />
        </Button>
      </header>
      {office.kind !== "site" && unplacedSite ? (
        <div className="site-banner site-banner--warn"><Icon src={icons.location} />We couldn’t place “{unplacedSite}” on the map, so Local and Other use your office for now.</div>
      ) : null}

      <section className="filters-header" aria-label="Search and tabs">
        <div className="search-row">
          <SearchBox vendors={allVendors} applied={search} onApply={setSearch} />
          <SortMenu value={sort} onChange={setSort} arrow={icons.arrow} />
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
          <FilterBar filters={filters} onChange={setFilters} />
          <SegmentedControl
            items={[
              { label: "List", icon: mapToggleIcons.list, active: view === "list" },
              { label: "Map", icon: mapToggleIcons.map, active: view === "map" },
            ]}
            onChange={changeView}
          />
          <div className="results-row">
            <span>
              {search?.kind === "location"
                ? <>Showing {shownCount}{shownCount < filtered.length ? ` of ${filtered.length}` : ""} subcontractors in {search.label}</>
                : <>Showing {shownCount} of {tabTotal} subcontractors{search ? <> matching “{searchLabel(search)}”</> : null}</>}
              {" "}· {selected.size} selected
            </span>
            {segmented ? <div className="jump-links">
              {local.length ? <Button variant="jump" onClick={() => jumpTo("local")}>
                Local ({local.length})
              </Button> : null}
              {other.length ? <Button variant="jump" onClick={() => jumpTo("other")}>
                Other ({other.length})
              </Button> : null}
            </div> : null}
          </div>
        </div>

        {view === "map" && filtered.length > 0 ? (
          <MapView
            vendors={mapVendors}
            selected={selected}
            onSelect={toggleSelected}
            onFavorite={toggleFavorite}
            onViewProfile={setProfileId}
            resetKey={resetKey}
            onShown={setMapShown}
            segmented={segmented}
          />
        ) : <div className="list-scroll">
        {filtered.length === 0 ? (
          <div className="empty-state">
            {search && !hasFilters(filters) ? <>
              <strong>No subcontractors match “{searchLabel(search)}”</strong>
              <span>Try a different name, city or zip code</span>
              <Button variant="jump" onClick={() => setSearch(null)}>Clear search</Button>
            </> : <>
              <strong>No subcontractors match {search ? "your search and filters" : "these filters"}</strong>
              <span>Try removing a filter{search ? " or changing your search" : ""}.</span>
              <span className="empty-state__actions">
                {search ? <Button variant="jump" onClick={() => setSearch(null)}>Clear search</Button> : null}
                {hasFilters(filters) ? <Button variant="jump" onClick={() => setFilters(NO_FILTERS)}>Reset filters</Button> : null}
              </span>
            </>}
          </div>
        ) : !segmented ? (
          <section className="vendor-section">
            <div className="vendor-list">
              {allSorted.slice(0, allBatch.shown).map((vendor) => (
                <VendorRow
                  key={vendor.id}
                  vendor={vendor}
                  selected={selected.has(vendor.id)}
                  onSelect={() => toggleSelected(vendor.id)}
                  onFavorite={() => toggleFavorite(vendor.id)}
                  onProfile={() => setProfileId(vendor.id)}
                />
              ))}
            </div>
            <BatchFooter batch={allBatch} />
          </section>
        ) : (
          <>
            {local.length ? <section className="vendor-section" ref={localRef}>
              <button type="button" className={`section-title section-toggle${collapsed.local ? " is-collapsed" : ""}`} aria-expanded={!collapsed.local} onClick={() => toggleSection("local")}>
                <Icon src={icons.sectionArrow} />LOCAL ({local.length})
              </button>
              {collapsed.local ? null : <>
              <div className="vendor-list">
                {local.slice(0, localBatch.shown).map((vendor) => (
                  <VendorRow
                    key={vendor.id}
                    vendor={vendor}
                    selected={selected.has(vendor.id)}
                    onSelect={() => toggleSelected(vendor.id)}
                    onFavorite={() => toggleFavorite(vendor.id)}
                    onProfile={() => setProfileId(vendor.id)}
                  />
                ))}
              </div>
              <BatchFooter batch={localBatch} />
              </>}
            </section> : null}

            {other.length ? <section className="vendor-section" ref={otherRef}>
              <button type="button" className={`section-title section-toggle${collapsed.other ? " is-collapsed" : ""}`} aria-expanded={!collapsed.other} onClick={() => toggleSection("other")}>
                <Icon src={icons.sectionArrow} />OTHER ({other.length})
              </button>
              {collapsed.other ? null : <>
              <div className="vendor-list">
                {other.slice(0, otherBatch.shown).map((vendor) => (
                  <VendorRow
                    key={vendor.id}
                    vendor={vendor}
                    selected={selected.has(vendor.id)}
                    onSelect={() => toggleSelected(vendor.id)}
                    onFavorite={() => toggleFavorite(vendor.id)}
                    onProfile={() => setProfileId(vendor.id)}
                  />
                ))}
              </div>
              <BatchFooter batch={otherBatch} />
              </>}
            </section> : null}
          </>
        )}
        </div>}
      </section>

      {profileVendor ? (
        <ProfilePanel vendor={profileVendor} onClose={closeProfile} />
      ) : null}

      <footer className="action-bar">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={selected.size === 0} onClick={() => onSubmit?.([...selected])}>
          {submitLabel}
        </Button>
      </footer>
    </main>
  );
}

export default App;
