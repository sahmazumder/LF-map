import { useEffect, useRef, useState } from "react";
import type { Vendor } from "./data";
import { Icon } from "./ui";

export type SortKey = "recommended" | "distance" | "company" | "quote" | "fix";
export const SORTS: Array<[SortKey, string]> = [
  ["recommended", "Recommended"],
  ["distance", "Distance"],
  ["company", "Jobs with my company"],
  ["quote", "Time to quote"],
  ["fix", "First time fix"],
];

const RATING_RANK: Record<Vendor["rating"], number> = { great: 0, exceeds: 1, meets: 2, none: 3, below: 4, poor: 5 };
const num = (value: string) => { const n = parseFloat(value.replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
const miles = (vendor: Vendor) => num(vendor.location.split(" · ")[1] ?? "") ?? Infinity;
/** Missing values always sort last, whatever the direction. */
const missingLast = (a: number | null, b: number | null, dir: 1 | -1) => (a === null && b === null ? 0 : a === null ? 1 : b === null ? -1 : (a - b) * dir);

/**
 * Sort rules (Figma "Sort menu" note). Segments stay Local then Other; this orders the subs inside each segment.
 * Recommended: jobs with me, then my office, then my company (most first); same counts, better rating first.
 * Distance: nearest first. Jobs with my company: most first, 0 last. Time to quote: fastest first, no quote history last.
 * First time fix: highest first, no completed jobs last.
 */
export function sortVendors(vendors: Vendor[], key: SortKey) {
  const rows = [...vendors];
  const recommended = (a: Vendor, b: Vendor) =>
    b.jobs[0] - a.jobs[0] || b.jobs[1] - a.jobs[1] || b.jobs[2] - a.jobs[2] || RATING_RANK[a.rating] - RATING_RANK[b.rating];
  const compare: Record<SortKey, (a: Vendor, b: Vendor) => number> = {
    recommended,
    distance: (a, b) => miles(a) - miles(b) || recommended(a, b),
    company: (a, b) => b.jobs[2] - a.jobs[2] || recommended(a, b),
    quote: (a, b) => missingLast(num(a.quote), num(b.quote), 1) || recommended(a, b),
    fix: (a, b) => missingLast(num(a.fix), num(b.fix), -1) || recommended(a, b),
  };
  // Stable sort: ties keep the data order.
  return rows.map((vendor, index) => ({ vendor, index })).sort((a, b) => compare[key](a.vendor, b.vendor) || a.index - b.index).map((entry) => entry.vendor);
}

/** Sort dropdown (Figma: Sort menu, "SORT BY" with the current choice highlighted). */
export function SortMenu({ value, onChange, arrow }: { value: SortKey; onChange: (value: SortKey) => void; arrow: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey, true); };
  }, [open]);
  return (
    <div className="sort-menu" ref={ref}>
      <button type="button" className="select-field sort-menu__button" aria-haspopup="listbox" aria-expanded={open} aria-label="Sort subcontractors" onClick={() => setOpen(!open)}>
        <span>{SORTS.find(([key]) => key === value)![1]}</span>
        <Icon src={arrow} />
      </button>
      {open ? (
        <div className="sort-menu__list" role="listbox" aria-label="Sort by">
          <span className="sort-menu__title">SORT BY</span>
          {SORTS.map(([key, label]) => (
            <button type="button" role="option" aria-selected={key === value} key={key} className={key === value ? "is-selected" : ""} onClick={() => { onChange(key); setOpen(false); }}>{label}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
