import { useEffect, useMemo, useRef, useState } from "react";
import { ProfileCoverage } from "./ProfileCoverage";
import { createPortal } from "react-dom";
import type { Vendor } from "./data";
import backIcon from "./profile-icons/back.svg";
import closeIcon from "./profile-icons/close.svg";
import locationIcon from "./profile-icons/location.svg";
import phoneIcon from "./profile-icons/phone.svg";
import mailIcon from "./profile-icons/mail.svg";
import globeIcon from "./profile-icons/globe.svg";
import dropdownSmIcon from "./profile-icons/dropdown-sm.svg";
import infoIcon from "./profile-icons/info.svg";
import trendUpIcon from "./profile-icons/trend-up.svg";
import trendDownIcon from "./profile-icons/trend-down.svg";
import editIcon from "./profile-icons/edit.svg";
import filterListIcon from "./profile-icons/filter-list.svg";
import dropdownIcon from "./profile-icons/dropdown.svg";
import checkOnIcon from "./profile-icons/check-on.svg";
import checkOffIcon from "./profile-icons/check-off.svg";
import radioOnIcon from "./profile-icons/radio-on.svg";
import radioOffIcon from "./profile-icons/radio-off.svg";
import aiIcon from "./profile-icons/ai.svg";

/** Feedback levels, always in this order (never reordered), with the feedback bar colors. */
const LEVELS = [
  { key: "far-exceeds", label: "Far exceeds", color: "#1FA881" },
  { key: "exceeds", label: "Exceeds", color: "#13AEAC" },
  { key: "meets", label: "Meets", color: "#268ED9" },
  { key: "below", label: "Below", color: "#FFB838" },
  { key: "far-below", label: "Far below", color: "#F25A68" },
] as const;

const MIX: Record<Vendor["rating"], number[]> = {
  great: [0.6, 0.3, 0.1, 0, 0],
  exceeds: [0.25, 0.5, 0.2, 0.05, 0],
  meets: [0.1, 0.25, 0.5, 0.15, 0],
  below: [0, 0.1, 0.3, 0.45, 0.15],
  poor: [0, 0, 0.1, 0.3, 0.6],
  none: [0, 0, 0, 0, 0],
};

/** Prototype data: split a sub's feedback count across the five levels (largest remainder, sums to the count). */
export function feedbackCounts(vendor: Vendor) {
  const total = vendor.feedbackCount;
  const raw = MIX[vendor.rating].map((share) => share * total);
  const counts = raw.map(Math.floor);
  let left = total - counts.reduce((sum, value) => sum + value, 0);
  raw.map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ index }) => { if (left > 0 && MIX[vendor.rating][index] > 0) { counts[index] += 1; left -= 1; } });
  return counts;
}

/** Segmented feedback bar: width = count / total, zero levels get no segment, min 6 px, 2 px gaps. */
export function FeedbackBar({ vendor, width = 140 }: { vendor: Vendor; width?: number }) {
  const counts = feedbackCounts(vendor);
  const total = counts.reduce((sum, value) => sum + value, 0);
  if (!total) return <span className="feedback-bar feedback-bar--empty" style={{ width }}>No feedback</span>;
  const shown = counts.map((count, index) => ({ count, level: LEVELS[index] })).filter((entry) => entry.count > 0);
  const usable = width - 2 * (shown.length - 1);
  const tooltip = shown.map((entry) => `${entry.level.label}: ${entry.count}`).join(" · ");
  return (
    <span className="feedback-bar" style={{ width }} title={tooltip} aria-label={tooltip}>
      {shown.map((entry) => (
        <i key={entry.level.key} style={{ background: entry.level.color, width: Math.max(6, (entry.count / total) * usable) }} />
      ))}
    </span>
  );
}

/** Figma icons keep their own exported size (the SVG root width/height). */
function Svg({ src, w, h }: { src: string; w: number; h: number }) {
  return <img src={src} width={w} height={h} alt="" className="pf-svg" />;
}

/** The rating label class used across the app, by feedback level (Far exceeds … Far below). */
const LEVEL_CLASS = ["great", "exceeds", "meets", "below", "poor"] as const;

const slug = (vendor: Vendor) => vendor.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
const seed = (vendor: Vendor) => [...vendor.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
const phone = (n: number, area: number) => `(${area}) ${String(200 + (n % 700)).padStart(3, "0")}-${String(1000 + ((n * 37) % 9000))}`;
const CONTACTS = ["Jordan Johnson", "Sam Patel", "Alex Rivera", "Taylor Brooks", "Morgan Kim", "Casey Nguyen", "Riley Chen", "Jamie Ortiz"];
const CAPABILITIES = [
  "AV Commissioning - Control Coding", "AV Commissioning - General", "AV Engineering - CAD", "AV Programmer - DSP Code",
  "Project Manager - AV", "Role - Lead Tech", "Support - Client Training", "Low Voltage - Structured Cabling",
  "Digital Signage - Install", "Video Conferencing - Install",
];
const PROJECTS = [
  "Conference Room Integration", "Install switches across equipment rooms", "Campus DSP Configuration", "Auditorium Audio System",
  "Display & Digital Signage Mounting", "Boardroom Video Wall", "Lobby Paging Upgrade", "Training Room AV Refresh",
];
const BUYERS = ["Peggy Floyd", "Daniel Hart", "Michael Chang", "Sarah Jenkins", "John Miller", "Priya Shah", "Luis Romero", "Emma Clarke"];
const NOTES: Array<Array<string | null>> = [
  ["Techs arrived 15 mins early, completed rack dressing cleanly, and passed the site audit on the first try without callbacks.", null, "Lead tech was polite with client staff on-site and left the workspace spotless."],
  ["Solid install with clear daily updates; one punch-list item was fixed the same day.", null, "Good workmanship and a complete closeout package."],
  ["Acoustic tuning was good, but daily site updates arrived late and one zone needed a second visit.", null, "Did what was scoped, nothing more."],
  ["Missed the first arrival window and needed a return trip to finish.", null, "Install passed, but communication was slow throughout."],
  ["Crew left before the job was done and we had to send another vendor.", null, "Several items failed inspection and follow-up was poor."],
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function summary(vendor: Vendor) {
  const name = vendor.name;
  switch (vendor.rating) {
    case "great": return `Buyers consistently praise ${name}’s clean, high-quality installations and punctual technicians, with most projects passing initial inspection without callbacks. However, multiple buyers cited communication issues notably delayed site updates and slow follow-ups and two jobs required a second visit for final adjustments`;
    case "exceeds": return `Buyers rate ${name}’s workmanship highly and say crews show up prepared. Some jobs needed a short return visit to close out punch-list items.`;
    case "meets": return `${name} generally delivers what was scoped. Buyers mention uneven communication and occasional second visits to finish work.`;
    case "below": return `Buyers report missed arrival windows and return trips at ${name}, though finished installs usually pass inspection.`;
    case "poor": return `Buyers report incomplete work and poor follow-up from ${name} on several recent jobs.`;
    default: return "";
  }
}

const TRENDS: Record<Vendor["rating"], Array<[string, boolean]>> = {
  great: [["Workmanship", true], ["Punctuality", true], ["Professionalism", true], ["Communication", false]],
  exceeds: [["Workmanship", true], ["Professionalism", true], ["Closeout", false]],
  meets: [["Workmanship", true], ["Communication", false], ["First time fix", false]],
  below: [["Punctuality", false], ["Communication", false], ["Workmanship", true]],
  poor: [["Completion", false], ["Communication", false]],
  none: [],
};

type Tab = "summary" | "profile" | "feedback";
type WorkType = "project" | "service";
type FeedbackFilter = { work: WorkType[]; range: null | { min: string; max: string } };
const NO_FILTER: FeedbackFilter = { work: [], range: null };

/** Prototype feedback: one entry per feedback (last 3 years), newest first. */
function feedbackFor(vendor: Vendor) {
  const n = seed(vendor);
  const counts = feedbackCounts(vendor);
  const levels = counts.flatMap((count, level) => Array.from({ length: count }, () => level));
  // Mix levels so the newest entries aren't all the same level.
  const order = levels.map((level, index) => ({ level, key: (index * 7 + n) % levels.length })).sort((a, b) => a.key - b.key);
  let day = new Date(2026, 9, 8).getTime();
  return order.map(({ level }, index) => {
    if (index) day -= (6 + ((n + index * 11) % 23)) * 86400000;
    const date = new Date(day);
    const cost = 4000 + ((n * 13 + index * 977) % 20) * 950;
    return {
      buyer: BUYERS[(n + index) % BUYERS.length],
      rfq: 4100 + ((n * 7 + index * 131) % 1500),
      project: PROJECTS[(n + index) % PROJECTS.length],
      work: ((n + index) % 4 === 3 ? "service" : "project") as WorkType,
      cost,
      level,
      fix: level < 2 || (level === 2 && index % 3 !== 1),
      date: `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`,
      note: NOTES[level][index % 3],
    };
  });
}

function FeedbackFilterMenu({ value, onApply, onClose }: { value: FeedbackFilter; onApply: (next: FeedbackFilter) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<FeedbackFilter>(value);
  const toggle = (work: WorkType) => setDraft((current) => ({ ...current, work: current.work.includes(work) ? current.work.filter((item) => item !== work) : [...current.work, work] }));
  const option = (checked: boolean, on: string, off: string, label: string, onClick: () => void, role: "checkbox" | "radio") => (
    <button type="button" role={role} aria-checked={checked} className="pf-menu__option" onClick={onClick}>
      <Svg src={checked ? on : off} w={20} h={20} />{label}
    </button>
  );
  return (
    <div className="pf-menu" role="dialog" aria-label="Filter feedback">
      <div className="pf-menu__group">
        <span className="pf-menu__header">WORK TYPE</span>
        {option(draft.work.includes("project"), checkOnIcon, checkOffIcon, "Project work", () => toggle("project"), "checkbox")}
        {option(draft.work.includes("service"), checkOnIcon, checkOffIcon, "Service work", () => toggle("service"), "checkbox")}
      </div>
      <div className="pf-menu__group">
        <span className="pf-menu__header">COST</span>
        {option(!draft.range, radioOnIcon, radioOffIcon, "All costs", () => setDraft((current) => ({ ...current, range: null })), "radio")}
        {option(Boolean(draft.range), radioOnIcon, radioOffIcon, "Range", () => setDraft((current) => ({ ...current, range: current.range ?? { min: "", max: "" } })), "radio")}
        {draft.range ? (
          <div className="pf-menu__range">
            <label>$<input inputMode="numeric" placeholder="Min" aria-label="Minimum cost" value={draft.range.min} onChange={(event) => setDraft((current) => ({ ...current, range: { ...current.range!, min: event.target.value.replace(/\D/g, "") } }))} /></label>
            <span>to</span>
            <label>$<input inputMode="numeric" placeholder="Max" aria-label="Maximum cost" value={draft.range.max} onChange={(event) => setDraft((current) => ({ ...current, range: { ...current.range!, max: event.target.value.replace(/\D/g, "") } }))} /></label>
          </div>
        ) : null}
      </div>
      <div className="pf-menu__footer">
        <button type="button" className="pf-btn pf-btn--text" onClick={() => { setDraft(NO_FILTER); onApply(NO_FILTER); onClose(); }}>Reset</button>
        <button type="button" className="pf-btn pf-btn--primary" onClick={() => { onApply(draft); onClose(); }}>Apply</button>
      </div>
    </div>
  );
}

export function ProfilePanel({ vendor, onClose }: { vendor: Vendor; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("summary");
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<FeedbackFilter>(NO_FILTER);
  const bodyRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const sections = { summary: useRef<HTMLDivElement>(null), profile: useRef<HTMLDivElement>(null), feedback: useRef<HTMLDivElement>(null) };
  const n = seed(vendor);
  const site = `${slug(vendor)}.example.com`;
  const contact = CONTACTS[n % CONTACTS.length];
  const [first, last] = contact.split(" ");
  const est = 1995 + (n % 25);
  const capabilities = n % 3 ? CAPABILITIES.slice(0, 7) : CAPABILITIES.filter((_, index) => index !== 2).slice(0, 8);
  const counts = feedbackCounts(vendor);
  const allFeedback = useMemo(() => feedbackFor(vendor), [vendor]);
  const shownFeedback = allFeedback.filter((item) => {
    if (filter.work.length && !filter.work.includes(item.work)) return false;
    if (filter.range) {
      if (filter.range.min && item.cost < Number(filter.range.min)) return false;
      if (filter.range.max && item.cost > Number(filter.range.max)) return false;
    }
    return true;
  });
  const filterCount = (filter.work.length ? 1 : 0) + (filter.range ? 1 : 0);

  // Esc closes an open menu first, then the profile (before the map card under it); focus moves into the panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      if (filterOpen) setFilterOpen(false);
      else if (breakdownOpen) setBreakdownOpen(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, filterOpen, breakdownOpen]);
  useEffect(() => { bodyRef.current?.focus(); }, []);

  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (event: MouseEvent) => { if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filterOpen]);

  useEffect(() => { setTab("summary"); setFilter(NO_FILTER); setBreakdownOpen(false); bodyRef.current?.scrollTo({ top: 0 }); }, [vendor.id]);

  // The tab follows the section in view.
  const onScroll = () => {
    const body = bodyRef.current;
    if (!body) return;
    const atBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
    const top = body.scrollTop + 24;
    const next: Tab = atBottom || (sections.feedback.current && sections.feedback.current.offsetTop <= top) ? "feedback"
      : sections.profile.current && sections.profile.current.offsetTop <= top ? "profile" : "summary";
    setTab(next);
  };

  const jump = (next: Tab) => {
    const body = bodyRef.current;
    const target = sections[next].current;
    if (body && target) body.scrollTo({ top: next === "summary" ? 0 : target.offsetTop - 24, behavior: "smooth" });
    setTab(next);
  };

  const tabButton = (key: Tab, label: string, badge?: number) => (
    <button type="button" role="tab" aria-selected={tab === key} className={`pf-tab${tab === key ? " is-active" : ""}`} onClick={() => jump(key)}>
      {label}{badge !== undefined ? <span className="pf-badge">{badge}</span> : null}
    </button>
  );

  return createPortal(
    <div className="profile-overlay" onClick={onClose}>
      <aside className="profile-panel pf" role="dialog" aria-modal="true" aria-label={`${vendor.name} profile`} onClick={(event) => event.stopPropagation()}>
        <header className="pf-top">
          <button type="button" className="pf-back" onClick={onClose}><Svg src={backIcon} w={11} h={11} />Back to subcontractors</button>
          <button type="button" className="pf-close" aria-label="Close profile" onClick={onClose}><Svg src={closeIcon} w={10} h={10} /></button>
        </header>

        <div className="pf-head">
          <div className="pf-identity">
            <span className={`avatar avatar--${vendor.avatar} pf-avatar`}>{vendor.initials}</span>
            <div className="pf-identity__copy">
              <h2>{vendor.name}</h2>
              <div className="pf-meta">
                <span><Svg src={locationIcon} w={10} h={12} />{vendor.location.split(" · ")[0]}</span>
                <span><Svg src={phoneIcon} w={11} h={11} />{phone(n, 214)}</span>
                <span><Svg src={mailIcon} w={12} h={10} />info@{site}</span>
                <span>Est. {est}</span>
                <span><Svg src={globeIcon} w={12} h={12} />www.{site}</span>
              </div>
              {vendor.feedbackCount ? <span className={`rating__label rating__label--${vendor.rating} pf-label`}>{vendor.feedback}</span> : <span className="rating__label rating__label--none pf-label">No feedback</span>}
            </div>
          </div>
          <nav className="pf-tabs" role="tablist" aria-label="Profile sections">
            {tabButton("summary", "Performance summary")}
            {tabButton("profile", "Profile & capabilities")}
            {tabButton("feedback", "Feedback", vendor.feedbackCount)}
          </nav>
        </div>

        <div className="pf-body" ref={bodyRef} tabIndex={-1} onScroll={onScroll}>
          <section className="pf-card" ref={sections.summary} aria-label="Performance summary">
            <div className="pf-overall">
              <span className="pf-eyebrow">OVERALL RATING</span>
              <strong className={`pf-overall__value pf-level-${vendor.rating}`}>{vendor.feedbackCount ? vendor.feedback : "No feedback yet"}</strong>
              {vendor.feedbackCount ? (
                <div className="pf-overall__meta">
                  <span>Feedback ({vendor.feedbackCount}) <i>•</i></span>
                  <button type="button" className="pf-breakdown" aria-expanded={breakdownOpen} onClick={() => setBreakdownOpen((open) => !open)}>
                    Rating Breakdown <Svg src={dropdownSmIcon} w={12} h={12} />
                  </button>
                </div>
              ) : null}
              {breakdownOpen ? (
                <ul className="pf-breakdown__list">
                  {LEVELS.map((level, index) => (
                    <li key={level.key}>
                      <span className="pf-breakdown__name">{level.label} expectations</span>
                      <span className="pf-breakdown__track"><i style={{ background: level.color, width: `${vendor.feedbackCount ? (counts[index] / vendor.feedbackCount) * 100 : 0}%` }} /></span>
                      <span className="pf-breakdown__count">{counts[index]}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="pf-stats">
              <div><span className="pf-eyebrow">W-2 TECHS</span><span>{vendor.w2}</span></div>
              <div className="pf-stats__jobs"><span className="pf-eyebrow">JOBS WITH</span>
                <span className="jobs-pill">{["Me", "Office", "Company"].map((label, index) => <span className="jobs-pill__item" key={label}><span>{label}</span><strong>{vendor.jobs[index]}</strong></span>)}</span>
              </div>
              <div><span className="pf-eyebrow pf-eyebrow--icon">TIME TO QUOTE <span title="Median time from request to quote, last 3 years"><Svg src={infoIcon} w={16} h={16} /></span></span><span>{vendor.quote}</span></div>
              <div><span className="pf-eyebrow">FIRST TIME FIX</span><span>{vendor.fix}</span></div>
            </div>
            <hr className="pf-divider" />
            {vendor.feedbackCount ? (
              <div className="pf-says">
                <p>{summary(vendor)}</p>
                <div className="pf-trends">
                  {TRENDS[vendor.rating].map(([label, up]) => (
                    <span key={label} className={up ? "is-up" : "is-down"}><Svg src={up ? trendUpIcon : trendDownIcon} w={16} h={16} />{label}</span>
                  ))}
                </div>
                <em className="pf-ai"><Svg src={aiIcon} w={16} h={16} />Generated by AI from Feedback</em>
              </div>
            ) : <p className="pf-muted">No feedback yet, so there is no summary.</p>}
          </section>

          <div className="pf-groups" ref={sections.profile}>
            <section className="pf-group pf-group--first">
              <span className="pf-eyebrow">PROFILE</span>
              <p>{vendor.name} has been serving the region since {est}, specializing in enterprise AV installations, system programming, and ongoing service for corporate, healthcare, and higher-ed environments. Our {vendor.w2}-person team handles everything from single-room builds to multi-site national rollouts, with a focus on quality craftsmanship and clear communication throughout every project.</p>
            </section>
            <section className="pf-group">
              <ProfileCoverage key={vendor.id} vendorId={vendor.id} />
            </section>
            <section className="pf-group">
              <span className="pf-eyebrow">MAIN CONTACT</span>
              <div className="pf-contact">
                <span className="pf-contact__avatar">{first[0]}{last[0]}</span>
                <div>
                  <strong>{contact}</strong>
                  <div className="pf-contact__meta">
                    <span><Svg src={phoneIcon} w={11} h={11} />{phone(n * 3, 469)}</span>
                    <span><Svg src={mailIcon} w={12} h={10} />{first.toLowerCase()}.{last.toLowerCase()}@{site}</span>
                  </div>
                </div>
              </div>
            </section>
            <section className="pf-group">
              <div className="pf-group__row">
                <span className="pf-eyebrow">TALENT POOLS</span>
                <button type="button" className="pf-edit"><Svg src={editIcon} w={11} h={11} /> Edit</button>
              </div>
              {vendor.favorite ? <div><span className="pf-pill">Preferred for Bank Project</span></div> : <span className="pf-muted">Not in a talent pool</span>}
            </section>
            <section className="pf-group">
              <span className="pf-eyebrow">CAPABILITIES</span>
              <ul className="pf-capabilities">{capabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>
            </section>
          </div>

          <section className="pf-feedback" ref={sections.feedback} aria-label="Feedback">
            <div className="pf-feedback__header">
              <span className="pf-eyebrow">FEEDBACK ({shownFeedback.length} of {allFeedback.length})</span>
              <div className="pf-filter" ref={filterRef}>
                <button type="button" className="pf-select" aria-expanded={filterOpen} aria-haspopup="dialog" onClick={() => setFilterOpen((open) => !open)}>
                  <Svg src={filterListIcon} w={24} h={24} />
                  <span className="pf-select__label">Filter{filterCount ? <span className="pf-badge">{filterCount}</span> : null}</span>
                  <Svg src={dropdownIcon} w={24} h={24} />
                </button>
                {filterOpen ? <FeedbackFilterMenu value={filter} onApply={setFilter} onClose={() => setFilterOpen(false)} /> : null}
              </div>
            </div>
            <div className="pf-reviews">
              {shownFeedback.map((item, index) => (
                <article key={index} className="pf-review">
                  <div className="pf-review__top">
                    <div className="pf-review__main">
                      <div className="pf-review__who"><strong>{item.buyer}</strong><span>· Total cost:</span><strong>${item.cost.toLocaleString("en-US")}</strong></div>
                      <div className="pf-review__rfq"><span>RFQ #{item.rfq} | {item.project}</span><span className="pf-chip">{item.work === "project" ? "Project work" : "Service work"}</span></div>
                      <div className="pf-review__rating">
                        <span className={`rating__label rating__label--${LEVEL_CLASS[item.level]}`}>{LEVELS[item.level].label} expectations</span>
                        <span className="pf-review__fix">· First time fix: <b className={item.fix ? "is-yes" : "is-no"}>{item.fix ? "Yes" : "No"}</b></span>
                      </div>
                    </div>
                    <span className="pf-review__date">{item.date}</span>
                  </div>
                  {item.note ? <p className="pf-review__note">“{item.note}”</p> : null}
                </article>
              ))}
              {!allFeedback.length ? <p className="pf-muted">No feedback in the last 3 years.</p> : null}
              {allFeedback.length && !shownFeedback.length ? (
                <p className="pf-muted">No feedback matches these filters. <button type="button" className="pf-link" onClick={() => setFilter(NO_FILTER)}>Reset filters</button></p>
              ) : null}
            </div>
          </section>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
