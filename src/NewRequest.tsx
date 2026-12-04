import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import App from "./App";
import { vendors } from "./data";
import { geocodeSite, SAMPLE_SITES, setReferencePoint } from "./mapData";
import { ICON, svg } from "./icons";

/** New request, step 1 of 2 (Figma: Request a Quote). Step 2 is Scope & Subcontractors. */
const WORK_TYPES = [
  { id: "project", title: "Project Work", text: "Multi-day, multi-tech program of work", icon: ICON.event },
  { id: "survey", title: "Site Survey", text: "Pre-deployment walkthrough + photos", icon: ICON.camera },
  { id: "service", title: "Service / Maintenance", text: "On-site troubleshooting and repair", icon: ICON.wrench },
  { id: "parts", title: "Equipment / Parts Replacement Only", text: "Drop-and-swap of equipment or parts", icon: ICON.chip },
  { id: "decom", title: "Decommissioning", text: "Remove and dispose of existing equipment", icon: ICON.remove },
  { id: "labor", title: "Additional Labor / On-site Hands", text: "Hands-on assistance for a remote engineer", icon: ICON.hands },
  { id: "videowall", title: "Video Wall", text: "Multi-display video wall installation", icon: ICON.grid },
  { id: "fasttrack", title: "FastTrack", text: "Pre-negotiated AV solutions for A/V Projects.", icon: ICON.sparkle },
];

type Form = { workType: string; title: string; jobId: string; po: string; client: string; opportunity: string; location: string };
const EMPTY: Form = { workType: "", title: "", jobId: "", po: "", client: "", opportunity: "", location: "" };

function Field({ label, required, value, onChange, error, icon, placeholder, list, hint }: { label: string; required?: boolean; value: string; onChange: (value: string) => void; error?: boolean; icon?: string; placeholder?: string; list?: string; hint?: string }) {
  return (
    <label className={`nr-field${error ? " has-error" : ""}`}>
      <span className="nr-field__label">{label}{required ? <> <span className="nr-required">*</span></> : null}</span>
      <span className="nr-input">{icon ? svg(icon) : null}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-required={required} aria-invalid={error} list={list} /></span>
      {hint && !error ? <span className="nr-hint">{hint}</span> : null}
      {error ? <span className="nr-error">{label} is required</span> : null}
    </label>
  );
}

function StepOne({ form, setForm, onBack, onNext }: { form: Form; setForm: React.Dispatch<React.SetStateAction<Form>>; onBack: () => void; onNext: () => void }) {
  const [tried, setTried] = useState(false);
  const [section, setSection] = useState<"work" | "info">("work");
  const workRef = useRef<HTMLElement>(null);
  const infoRef = useRef<HTMLElement>(null);
  const set = (key: keyof Form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  // Left nav follows the section in view.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setSection(visible.target === infoRef.current ? "info" : "work");
    }, { rootMargin: "-30% 0px -60% 0px" });
    [workRef.current, infoRef.current].forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, []);
  const jump = (target: "work" | "info") => { setSection(target); (target === "work" ? workRef : infoRef).current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  const missing = { workType: !form.workType, title: !form.title.trim(), client: !form.client.trim(), location: !form.location.trim() };
  const next = () => {
    setTried(true);
    if (Object.values(missing).some(Boolean)) { jump(missing.workType ? "work" : "info"); return; }
    onNext();
  };

  return (
    <>
      <div className="nr-body">
        <nav className="nr-nav" aria-label="Form sections">
          <button type="button" className={section === "work" ? "is-active" : ""} onClick={() => jump("work")}>{svg(ICON.workType)}Work type</button>
          <button type="button" className={section === "info" ? "is-active" : ""} onClick={() => jump("info")}>{svg(ICON.doc)}Project info</button>
        </nav>
        <div className="nr-panel">
          <section ref={workRef} className="nr-section" aria-labelledby="nr-work">
            <h2 id="nr-work">What best describes this work?</h2>
            <p>Pick the option that most closely matches your scope.</p>
            <div className="nr-cards" role="radiogroup" aria-label="Work type">
              {WORK_TYPES.map((type) => {
                const on = form.workType === type.id;
                return (
                  <button key={type.id} type="button" role="radio" aria-checked={on} className={`nr-card${on ? " is-selected" : ""}`} onClick={() => set("workType")(type.id)}>
                    <span className="nr-card__icon">{svg(type.icon)}</span>
                    <span className="nr-card__copy"><strong>{type.title}</strong><span>{type.text}</span></span>
                    {on ? <span className="nr-card__check">{svg(ICON.check)}</span> : null}
                  </button>
                );
              })}
            </div>
            {tried && missing.workType ? <span className="nr-error">Pick a work type</span> : null}
          </section>
          <hr className="nr-divider" />
          <section ref={infoRef} className="nr-section" aria-labelledby="nr-info">
            <h2 id="nr-info">Project info</h2>
            <p>Core details about this project. You’ll add scope, schedule, and subcontractors next.</p>
            <Field label="Project title" required value={form.title} onChange={set("title")} error={tried && missing.title} placeholder="e.g. Executive Boardroom Dual-Display & Ceiling Mic System" />
            <div className="nr-row">
              <Field label="Job ID" value={form.jobId} onChange={set("jobId")} />
              <Field label="PO Number" value={form.po} onChange={set("po")} />
            </div>
            <div className="nr-row">
              <Field label="Client name" required value={form.client} onChange={set("client")} error={tried && missing.client} placeholder="e.g. Delta Holdings" />
              <Field label="Opportunity ID" value={form.opportunity} onChange={set("opportunity")} />
            </div>
            <Field label="Location" required icon={ICON.pin} value={form.location} onChange={set("location")} error={tried && missing.location} placeholder="e.g. 123 William Street, Manhattan, NY 10038" list="nr-sites" hint="Project site address. Local subs are the ones whose coverage includes this site." />
            <datalist id="nr-sites">{SAMPLE_SITES.map((site) => <option key={site} value={site} />)}</datalist>
          </section>
          <div className="nr-actions">
            <button type="button" className="home-btn nr-btn--primary" onClick={next}>Next</button>
            <button type="button" className="home-btn nr-btn--text" onClick={onBack}>Save for later</button>
          </div>
        </div>
      </div>
    </>
  );
}

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <div className="nr-steps">
      <span className={`nr-step${step === 1 ? " is-current" : ""}`}><i />Step 1 of 2 — Project basics</span>
      <span className="nr-steps__line" />
      <span className={`nr-step${step === 2 ? " is-current" : ""}`}><i />Step 2 — Scope &amp; subcontractors</span>
    </div>
  );
}

const STEP2_NAV: Array<[string, string]> = [["Project team", ICON.workType], ["Location contact", ICON.pin], ["Documents", ICON.folder], ["Scope of Work", ICON.lines], ["Project schedule", ICON.calendar], ["Request details", ICON.clipboard], ["Subcontractors", ICON.store]];

/** Step 2 (Figma 3287-4131): pick subs by name or from Browse all Subs (the sub list in a side drawer), plus internal notes. */
function StepTwo({ subs, setSubs, note, setNote, onBack, onBrowse, onSend }: { subs: string[]; setSubs: (ids: string[]) => void; note: string; setNote: (value: string) => void; onBack: () => void; onBrowse: () => void; onSend: () => void }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? vendors.filter((vendor) => vendor.name.toLowerCase().includes(q) && !subs.includes(vendor.id)).slice(0, 6) : [];
  }, [query, subs]);
  const add = (id: string) => { setSubs([...subs, id]); setQuery(""); setOpen(false); setActive(0); };
  const chosen = subs.map((id) => vendors.find((vendor) => vendor.id === id)).filter((vendor): vendor is NonNullable<typeof vendor> => Boolean(vendor));

  return (
    <div className="nr-body">
      <nav className="nr-nav" aria-label="Form sections">
        {STEP2_NAV.map(([label, icon]) => <button key={label} type="button" className={label === "Subcontractors" ? "is-active" : ""} aria-current={label === "Subcontractors" ? "step" : undefined}>{svg(icon)}{label}</button>)}
      </nav>
      <div className="nr-panel">
        <section className="nr-section" aria-labelledby="nr-subs">
          <h2 id="nr-subs" className="nr-h3">Request quotes from subcontractors</h2>
          <p>Anyone on the project team can view this request in LaborFlex and gets email notifications when it’s updated.</p>
          <div className="nr-subsearch">
            <div className="nr-combo">
              <span className="nr-input">{svg(ICON.store)}<input
                value={query}
                placeholder="Search subcontractors by name..."
                aria-label="Search subcontractors by name"
                role="combobox"
                aria-expanded={open && matches.length > 0}
                onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && matches.length) { event.preventDefault(); setActive((active + 1) % matches.length); }
                  if (event.key === "ArrowUp" && matches.length) { event.preventDefault(); setActive((active - 1 + matches.length) % matches.length); }
                  if (event.key === "Enter" && matches[active]) { event.preventDefault(); add(matches[active].id); }
                  if (event.key === "Escape") setOpen(false);
                }}
              /></span>
              {open && query.trim() ? (
                <div className="search-menu" role="listbox">
                  {matches.length ? matches.map((vendor, index) => (
                    <div key={vendor.id} role="option" aria-selected={index === active} className={`search-option${index === active ? " is-active" : ""}`} onMouseMove={() => setActive(index)} onMouseDown={(event) => { event.preventDefault(); add(vendor.id); }}>
                      <span className={`avatar avatar--${vendor.avatar} nr-mini-avatar`}>{vendor.initials}</span>
                      <span className="search-option__text">{vendor.name}</span>
                      <span className="search-option__meta">{vendor.location.split(" · ")[0]}</span>
                    </div>
                  )) : <div className="search-option nr-nomatch">No subcontractors match “{query.trim()}”</div>}
                </div>
              ) : null}
            </div>
            <button type="button" className="nr-browse" onClick={onBrowse}>Browse all Subs {svg(ICON.openNew)}</button>
          </div>
          {chosen.length ? (
            <ul className="nr-chosen" aria-label="Subcontractors on this request">
              {chosen.map((vendor) => (
                <li key={vendor.id}>
                  <span className={`avatar avatar--${vendor.avatar}`}>{vendor.initials}</span>
                  <span className="nr-chosen__name">{vendor.name}</span>
                  <button type="button" className="nr-remove" aria-label={`Remove ${vendor.name}`} onClick={() => setSubs(subs.filter((id) => id !== vendor.id))}>{svg(ICON.close)}</button>
                </li>
              ))}
            </ul>
          ) : <p className="nr-empty">No subcontractors added yet. Search by name or browse all subs.</p>}
        </section>
        <hr className="nr-divider" />
        <section className="nr-section" aria-labelledby="nr-internal">
          <h2 id="nr-internal" className="nr-h3">Internal use only</h2>
          <p>This section is only visible internally. It is never visible to Subcontractors.</p>
          <label className="nr-field">
            <span className="nr-field__label">Internal notes</span>
            <span className="nr-hint">Notes for your team or dispatch partners. Subcontractors never see this.</span>
            <textarea className="nr-textarea" placeholder="Note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} />
          </label>
        </section>
        <hr className="nr-divider" />
        <div className="nr-actions nr-actions--split">
          <button type="button" className="home-btn nr-btn--text" onClick={onBack}>Back</button>
          <button type="button" className="home-btn nr-btn--primary" disabled={!subs.length} onClick={onSend}>Review and send</button>
        </div>
      </div>
    </div>
  );
}

export function NewRequest({ onExit }: { onExit: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<Form>(EMPTY);
  const [subs, setSubs] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [unplaced, setUnplaced] = useState<string | undefined>();
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // Browse all Subs measures Local / Other from the project site; leaving the drawer goes back to your office.
  const openBrowse = () => {
    const site = geocodeSite(form.location);
    setReferencePoint(site);
    setUnplaced(site ? undefined : form.location.trim());
    setDrawer(true);
  };
  const closeBrowse = () => { setReferencePoint(null); setDrawer(false); };
  useEffect(() => () => setReferencePoint(null), []);
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawer]);

  return (
    <section className="nr">
      <div className="nr-head">
        <button type="button" className="nr-back" onClick={step === 2 ? () => setStep(1) : onExit}>{svg(ICON.back)}Back</button>
        <h1>Request a Quote</h1>
        <Steps step={step} />
      </div>
      {step === 1
        ? <StepOne form={form} setForm={setForm} onBack={onExit} onNext={() => setStep(2)} />
        : <StepTwo subs={subs} setSubs={setSubs} note={note} setNote={setNote} onBack={() => setStep(1)} onBrowse={openBrowse} onSend={onExit} />}
      {drawer ? createPortal(
        <div className="sub-drawer" role="dialog" aria-modal="true" aria-label="Which subcontractors do you want a quote from?">
          <div className="sub-drawer__scrim" onClick={closeBrowse} />
          <div className="sub-drawer__panel"><div className="sub-drawer__scroll">
            <App
              title="Which subcontractors do you want a quote from?"
              initialSelected={subs}
              submitLabel="Add to Request"
              unplacedSite={unplaced}
              onClose={closeBrowse}
              onSubmit={(ids) => { setSubs([...subs.filter((id) => ids.includes(id)), ...ids.filter((id) => !subs.includes(id))]); closeBrowse(); }}
            />
          </div></div>
        </div>, document.body) : null}
    </section>
  );
}
