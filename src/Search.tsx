import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Vendor } from "./data";
import { Icon } from "./ui";

const assets = "/assets";
const icons = { search: `${assets}/aa407.svg`, location: `${assets}/4469e.svg`, people: `${assets}/42c14.svg` };

/** Prototype data: one zip per city; Dallas subs are spread over three zips. */
const CITY_ZIPS: Record<string, string[]> = {
  "Dallas, TX": ["75201", "75204", "75207"], "Irving, TX": ["75038"], "Garland, TX": ["75040"], "Carrollton, TX": ["75006"],
  "Richardson, TX": ["75080"], "Grand Prairie, TX": ["75050"], "Mesquite, TX": ["75149"], "Arlington, TX": ["76010"], "Plano, TX": ["75074"],
  "Fort Worth, TX": ["76102"], "Frisco, TX": ["75034"], "Denton, TX": ["76201"], "Houston, TX": ["77002"], "Oklahoma City, OK": ["73102"],
  "San Antonio, TX": ["78205"], "Phoenix, AZ": ["85004"], "Tulsa, OK": ["74103"], "Flagstaff, AZ": ["86001"], "Albuquerque, NM": ["87102"],
  "Denver, CO": ["80202"], "Salt Lake City, UT": ["84101"], "Boise, ID": ["83702"], "Portland, OR": ["97204"], "Seattle, WA": ["98101"],
  "Austin, TX": ["78701"], "Chicago, IL": ["60601"], "Atlanta, GA": ["30303"], "Miami, FL": ["33130"], "New Orleans, LA": ["70112"], "Boston, MA": ["02108"],
};

export const vendorCity = (vendor: Vendor) => vendor.location.split(" · ")[0];
export function vendorZip(vendor: Vendor) {
  const zips = CITY_ZIPS[vendorCity(vendor)] ?? ["00000"];
  const n = [...vendor.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return zips[n % zips.length];
}

/** What the list is searched by, once applied (Enter or a suggestion). Typing alone never filters. */
export type AppliedSearch =
  | { kind: "keyword"; text: string }
  | { kind: "location"; city: string; zip?: string; label: string }
  | { kind: "sub"; id: string; label: string };

export const searchLabel = (search: AppliedSearch) => (search.kind === "keyword" ? search.text : search.label);
export const searchKey = (search: AppliedSearch | null) => (search ? `${search.kind}:${searchLabel(search).toLowerCase()}` : "");

/** Keyword search covers name, city, state and zip. */
export function matchesSearch(vendor: Vendor, search: AppliedSearch | null) {
  if (!search) return true;
  if (search.kind === "sub") return vendor.id === search.id;
  if (search.kind === "location") return vendorCity(vendor) === search.city && (!search.zip || vendorZip(vendor) === search.zip);
  const query = search.text.trim().toLowerCase();
  return [vendor.name, vendorCity(vendor), vendorZip(vendor)].some((field) => field.toLowerCase().includes(query));
}

type Suggestion =
  | { type: "keyword"; text: string }
  | { type: "location"; city: string; zip?: string; label: string; count: number }
  | { type: "sub"; vendor: Vendor };

const startsWord = (text: string, query: string) => text.toLowerCase().split(/[\s,]+/).some((word) => word.startsWith(query)) || text.toLowerCase().startsWith(query);

/** Bold the typed part (Figma: matched characters are bold). */
function Match({ text, query }: { text: string; query: string }): ReactNode {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || at < 0) return text;
  return <>{text.slice(0, at)}<strong>{text.slice(at, at + query.length)}</strong>{text.slice(at + query.length)}</>;
}

function suggestionsFor(query: string, vendors: Vendor[]): Suggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const count = (city: string, zip?: string) => vendors.filter((vendor) => vendorCity(vendor) === city && (!zip || vendorZip(vendor) === zip)).length;
  const cities = [...new Set(vendors.map(vendorCity))];
  const locations: Suggestion[] = [];
  if (/^\d/.test(q)) {
    for (const city of cities) for (const zip of CITY_ZIPS[city] ?? []) if (zip.startsWith(q)) locations.push({ type: "location", city, zip, label: `${zip} · ${city}`, count: count(city, zip) });
  } else {
    for (const city of cities.filter((city) => startsWord(city, q)).sort((a, b) => count(b) - count(a) || a.localeCompare(b))) {
      locations.push({ type: "location", city, label: city, count: count(city) });
      const zips = CITY_ZIPS[city] ?? [];
      if (zips.length > 1) for (const zip of zips) locations.push({ type: "location", city, zip, label: `${city} ${zip}`, count: count(city, zip) });
    }
  }
  const subs: Suggestion[] = vendors
    .filter((vendor) => vendor.name.toLowerCase().includes(q))
    .sort((a, b) => Number(startsWord(b.name, q)) - Number(startsWord(a.name, q)))
    .slice(0, 5)
    .map((vendor) => ({ type: "sub", vendor }));
  return [{ type: "keyword", text: query.trim() }, ...locations.filter((location) => location.type === "location" && location.count > 0).slice(0, 3), ...subs];
}

/**
 * Search field with typeahead (Figma: Search flow). Typing shows suggestions only; Enter applies the typed text as a
 * keyword, and a location or sub suggestion applies that. One search at a time; the clear button removes it.
 */
export function SearchBox({ vendors, applied, onApply }: { vendors: Vendor[]; applied: AppliedSearch | null; onApply: (search: AppliedSearch | null) => void }) {
  const [text, setText] = useState(applied ? searchLabel(applied) : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const items = useMemo(() => (open ? suggestionsFor(text, vendors) : []), [open, text, vendors]);

  useEffect(() => { setText(applied ? searchLabel(applied) : ""); }, [applied]);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const choose = (item: Suggestion) => {
    setOpen(false);
    if (item.type === "keyword") onApply(item.text ? { kind: "keyword", text: item.text } : null);
    else if (item.type === "location") onApply({ kind: "location", city: item.city, zip: item.zip, label: item.zip ? `${item.city} ${item.zip}` : item.city });
    else onApply({ kind: "sub", id: item.vendor.id, label: item.vendor.name });
  };
  const clear = () => { setText(""); setOpen(false); onApply(null); input.current?.focus(); };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && items.length) { event.preventDefault(); setActive((index) => (index + 1) % items.length); }
    else if (event.key === "ArrowUp" && items.length) { event.preventDefault(); setActive((index) => (index - 1 + items.length) % items.length); }
    else if (event.key === "Enter") { event.preventDefault(); if (items[active]) choose(items[active]); else if (!text.trim()) clear(); else choose({ type: "keyword", text: text.trim() }); }
    else if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); }
  };

  const q = text.trim();
  const locations = items.filter((item) => item.type === "location");
  const subs = items.filter((item) => item.type === "sub");
  const row = (item: Suggestion) => {
    const index = items.indexOf(item);
    const props = { key: index, role: "option", "aria-selected": index === active, className: `search-option${index === active ? " is-active" : ""}`, onMouseMove: () => setActive(index), onMouseDown: (event: React.MouseEvent) => { event.preventDefault(); choose(item); } };
    if (item.type === "keyword") return <div {...props}><Icon src={icons.search} /><span className="search-option__text">Search for “<Match text={item.text} query={q} />”</span><span className="search-option__meta">Enter</span></div>;
    if (item.type === "location") return <div {...props}><Icon src={icons.location} /><span className="search-option__text"><Match text={item.label} query={q} /></span><span className="search-option__meta">{item.count} {item.count === 1 ? "sub" : "subs"}</span></div>;
    return <div {...props}><Icon src={icons.people} /><span className="search-option__text"><Match text={item.vendor.name} query={q} /></span><span className="search-option__meta">{vendorCity(item.vendor)}</span></div>;
  };

  return (
    <div className="search-box" ref={wrap}>
      <label className={`search-field${open && items.length ? " is-open" : ""}`}>
        <Icon src={icons.search} />
        <input
          ref={input}
          value={text}
          onChange={(event) => { setText(event.target.value); setActive(0); setOpen(Boolean(event.target.value.trim())); if (!event.target.value && applied) onApply(null); }}
          onFocus={() => { if (text.trim() && (!applied || text !== searchLabel(applied))) setOpen(true); }}
          onKeyDown={onKeyDown}
          placeholder="Search by sub name or location"
          aria-label="Search by subcontractor name, city, state or zip code"
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-autocomplete="list"
        />
        {text ? <button type="button" className="search-clear" aria-label="Clear search" onClick={clear}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="currentColor" /><path d="M7 7l6 6M13 7l-6 6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg></button> : null}
      </label>
      {open && items.length ? (
        <div className="search-menu" role="listbox" aria-label="Search suggestions">
          {row(items[0])}
          {locations.length ? <div className="search-group">LOCATIONS</div> : null}
          {locations.map(row)}
          {subs.length ? <div className="search-group">SUBCONTRACTORS</div> : null}
          {subs.map(row)}
        </div>
      ) : null}
    </div>
  );
}
