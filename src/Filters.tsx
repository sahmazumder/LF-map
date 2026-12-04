import { useEffect, useRef, useState } from "react";
import type { Vendor } from "./data";
import { isLocal } from "./mapData";
import { Button, Icon } from "./ui";

const assets = "/assets";
const icons = {
  relationship: `${assets}/c1488.svg`,
  coverage: `${assets}/bb979.svg`,
  talent: `${assets}/aa682.svg`,
  fix: `${assets}/009cd.svg`,
  time: `${assets}/c034d.svg`,
  cost: `${assets}/46d2e.svg`,
  search: `${assets}/aa407.svg`,
};

export const TALENT_POOLS = ["AV Install Pros", "Certified Low-Voltage", "Enterprise Rollouts", "Network Cabling Tier 1", "Retail Refresh Crew"];

const seed = (vendor: Vendor) => [...vendor.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
/** Prototype data: which talent pools a sub is in (favorites are always in at least one). */
export function vendorPools(vendor: Vendor) {
  const n = seed(vendor);
  const pools = TALENT_POOLS.filter((_, index) => (n + index * 7) % 5 === 0);
  return vendor.favorite && !pools.length ? [TALENT_POOLS[n % TALENT_POOLS.length]] : pools;
}
/** Prototype data: the sub's average job cost in dollars. */
export const vendorCost = (vendor: Vendor) => 2000 + ((seed(vendor) * 137) % 14) * 1000;

type Relationship = "me" | "office" | "company" | "favorites";
type Coverage = "any" | "local" | "local-travels" | "nationwide";
export type Filters = {
  relationship: Relationship[];
  coverage: Coverage;
  pools: string[];
  fix: 0 | 90 | 80 | 70;
  quote: "any" | "under8";
  cost: { min?: number; max?: number } | null;
};
export const NO_FILTERS: Filters = { relationship: [], coverage: "any", pools: [], fix: 0, quote: "any", cost: null };

const hours = (value: string) => { const n = parseFloat(value); return Number.isFinite(n) ? n : null; };

export function matchesFilters(vendor: Vendor, filters: Filters) {
  const [me, office, company] = vendor.jobs;
  if (filters.relationship.length) {
    const hit = filters.relationship.some((key) => (key === "me" && me > 0) || (key === "office" && office > 0) || (key === "company" && company > 0) || (key === "favorites" && vendor.favorite));
    if (!hit) return false;
  }
  if (filters.coverage === "local" && !isLocal(vendor.id)) return false;
  if (filters.coverage === "local-travels" && !isLocal(vendor.id) && vendor.signal !== "travels") return false;
  if (filters.coverage === "nationwide" && vendor.signal !== "nationwide") return false;
  if (filters.pools.length && !vendorPools(vendor).some((pool) => filters.pools.includes(pool))) return false;
  if (filters.fix) { const fix = hours(vendor.fix); if (fix === null || fix < filters.fix) return false; }
  if (filters.quote === "under8") { const quote = hours(vendor.quote); if (quote === null || quote >= 8) return false; }
  if (filters.cost) {
    const cost = vendorCost(vendor);
    if (filters.cost.min !== undefined && cost < filters.cost.min) return false;
    if (filters.cost.max !== undefined && cost > filters.cost.max) return false;
  }
  return true;
}

export const hasFilters = (filters: Filters) => JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

const RELATIONSHIP: Array<[Relationship, string]> = [["me", "I worked with them"], ["office", "My office worked with them"], ["company", "My company worked with them"], ["favorites", "Favorites"]];
const COVERAGE: Array<[Coverage, string]> = [["any", "Any"], ["local", "Local only"], ["local-travels", "Local + travels to site"], ["nationwide", "Nationwide"]];
const FIX: Array<[Filters["fix"], string]> = [[0, "Any"], [90, "90% or higher"], [80, "80% or higher"], [70, "70% or higher"]];
const QUOTE: Array<[Filters["quote"], string]> = [["any", "Any"], ["under8", "< 8 hr"]];
const money = (value: number) => `$${value.toLocaleString("en-US")}`;

function summary(key: keyof Filters, filters: Filters) {
  switch (key) {
    case "relationship": return filters.relationship.length ? (filters.relationship.length === 1 ? RELATIONSHIP.find(([value]) => value === filters.relationship[0])![1] : `${filters.relationship.length} selected`) : "Any";
    case "coverage": return COVERAGE.find(([value]) => value === filters.coverage)![1];
    case "pools": return filters.pools.length ? (filters.pools.length === 1 ? filters.pools[0] : `${filters.pools.length} pools`) : "Any";
    case "fix": return FIX.find(([value]) => value === filters.fix)![1];
    case "quote": return QUOTE.find(([value]) => value === filters.quote)![1];
    case "cost": {
      if (!filters.cost) return "Any";
      const { min, max } = filters.cost;
      return min !== undefined && max !== undefined ? `${money(min)}–${money(max)}` : min !== undefined ? `${money(min)}+` : `Up to ${money(max!)}`;
    }
  }
}

const CHIPS: Array<{ key: keyof Filters; label: string; icon: string }> = [
  { key: "relationship", label: "Relationship", icon: icons.relationship },
  { key: "coverage", label: "Coverage", icon: icons.coverage },
  { key: "pools", label: "Talent pool", icon: icons.talent },
  { key: "fix", label: "First time fix", icon: icons.fix },
  { key: "quote", label: "Time to quote", icon: icons.time },
  { key: "cost", label: "Cost", icon: icons.cost },
];

function Radio<T extends string | number>({ options, value, onChange, name }: { options: Array<[T, string]>; value: T; onChange: (value: T) => void; name: string }) {
  return (
    <>{options.map(([option, label]) => (
      <label className="filter-option" key={String(option)}>
        <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
        <span>{label}</span>
      </label>
    ))}</>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="filter-option">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

function Popover({ field, filters, onApply, onClose }: { field: keyof Filters; filters: Filters; onApply: (next: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(filters);
  const [poolQuery, setPoolQuery] = useState("");
  const [range, setRange] = useState(Boolean(filters.cost));
  const [min, setMin] = useState(filters.cost?.min?.toString() ?? "");
  const [max, setMax] = useState(filters.cost?.max?.toString() ?? "");
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]);

  const apply = () => {
    let next = draft;
    if (field === "cost") {
      const lo = min.trim() ? Number(min.replace(/[^0-9.]/g, "")) : undefined;
      const hi = max.trim() ? Number(max.replace(/[^0-9.]/g, "")) : undefined;
      next = { ...draft, cost: range && (lo !== undefined || hi !== undefined) ? { min: lo, max: hi } : null };
    }
    onApply(next);
  };
  const clear = () => onApply({ ...filters, [field]: NO_FILTERS[field] });

  const pools = TALENT_POOLS.filter((pool) => pool.toLowerCase().includes(poolQuery.trim().toLowerCase()));
  return (
    <div className="filter-popover" role="dialog" aria-label={CHIPS.find((chip) => chip.key === field)!.label} onKeyDown={(event) => { if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT" && field !== "relationship" && field !== "pools") apply(); }}>
      <div className="filter-popover__body">
        {field === "relationship" ? RELATIONSHIP.map(([value, label]) => <Check key={value} label={label} checked={draft.relationship.includes(value)} onChange={() => set("relationship", toggle(draft.relationship, value))} />) : null}
        {field === "coverage" ? <Radio name="coverage" options={COVERAGE} value={draft.coverage} onChange={(value) => set("coverage", value)} /> : null}
        {field === "fix" ? <Radio name="fix" options={FIX} value={draft.fix} onChange={(value) => set("fix", value)} /> : null}
        {field === "quote" ? <Radio name="quote" options={QUOTE} value={draft.quote} onChange={(value) => set("quote", value)} /> : null}
        {field === "pools" ? (
          <>
            <label className="filter-search"><Icon src={icons.search} /><input autoFocus value={poolQuery} onChange={(event) => setPoolQuery(event.target.value)} placeholder="Search talent pools" aria-label="Search talent pools" /></label>
            {draft.pools.length ? <span className="filter-group">Selected</span> : null}
            {draft.pools.map((pool) => <Check key={`s-${pool}`} label={pool} checked onChange={() => set("pools", toggle(draft.pools, pool))} />)}
            <span className="filter-group">All pools</span>
            {pools.filter((pool) => !draft.pools.includes(pool)).map((pool) => <Check key={pool} label={pool} checked={false} onChange={() => set("pools", toggle(draft.pools, pool))} />)}
            {!pools.length ? <span className="filter-empty">No pools match</span> : null}
          </>
        ) : null}
        {field === "cost" ? (
          <>
            <Radio name="cost" options={[["any", "Any"], ["range", "Range"]] as Array<["any" | "range", string]>} value={range ? "range" : "any"} onChange={(value) => setRange(value === "range")} />
            <div className="filter-range">
              <input inputMode="numeric" placeholder="Min $" aria-label="Minimum cost" value={min} onChange={(event) => { setMin(event.target.value); setRange(true); }} />
              <span>to</span>
              <input inputMode="numeric" placeholder="Max $" aria-label="Maximum cost" value={max} onChange={(event) => { setMax(event.target.value); setRange(true); }} />
            </div>
          </>
        ) : null}
      </div>
      <div className="filter-popover__footer">
        <Button variant="jump" onClick={clear}>Clear</Button>
        <Button variant="primary" className="filter-apply" onClick={() => { apply(); onClose(); }}>Apply</Button>
      </div>
    </div>
  );
}

/** Filter chips (Figma: Browse subcontractors, filter popovers). Default Any; Reset shows only when a filter is applied. */
export function FilterBar({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  const [open, setOpen] = useState<keyof Filters | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(null); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopImmediatePropagation(); setOpen(null); } };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey, true); };
  }, [open]);

  return (
    <div className="filter-bar" ref={ref}>
      {CHIPS.map((chip) => {
        const applied = JSON.stringify(filters[chip.key]) !== JSON.stringify(NO_FILTERS[chip.key]);
        return (
          <div className="filter-chip-wrap" key={chip.key}>
            <Button variant="chip" className={applied ? "is-applied" : ""} aria-expanded={open === chip.key} onClick={() => setOpen(open === chip.key ? null : chip.key)}>
              <Icon src={chip.icon} />
              <span>{chip.label}:</span> <strong>{summary(chip.key, filters)}</strong>
            </Button>
            {open === chip.key ? <Popover field={chip.key} filters={filters} onApply={(next) => { onChange(next); setOpen(null); }} onClose={() => setOpen(null)} /> : null}
          </div>
        );
      })}
      {hasFilters(filters) ? <Button variant="jump" className="filter-reset" onClick={() => onChange(NO_FILTERS)}>Reset</Button> : null}
    </div>
  );
}
