import { useCallback, useEffect, useRef, useState } from "react";
import {
  IconArrowRight, IconBuilding, IconCalendar, IconChat, IconCheckCircle, IconChevronLeft, IconClose, IconDownload,
  IconInfo, IconLock, IconMailOutline, IconMore, IconPencil, IconPhone, IconPin, IconReceipt, IconShare,
} from "./rdIcons";
import { DAY_MS, EMPTY_DRAFT, FEEDBACK_WINDOW_DAYS, RATINGS, formatDate, isBlank, type Feedback, type FeedbackDraft } from "./feedback";
import "./requestDetail.css";

/** Request detail (Figma: Vendor Quality System). Work orders → Approve work → Private feedback. All classes are rd-* so nothing leaks into the map. */
export type RequestRow = {
  id: number; title: string; job: number; opp: number; status: string; tone: string;
  client: string; place: string; street?: string; schedule: string; po: number;
};

export const WORK_ORDERS = [
  { id: 8, type: "Labor", provider: "Bob Jones", hours: 8, cost: 500 },
  { id: 9, type: "Labor", provider: "Bob Jones", hours: 8, cost: 500 },
  { id: 10, type: "Labor", provider: "Bob Jones", hours: 8, cost: 250 },
  { id: 11, type: "Labor", provider: "Bob Jones", hours: 8, cost: 250 },
];
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const SUB = "Acme Corp";
const RATING_TIPS: Array<[string, string]> = [
  ["Far exceeded", "Went above and beyond the scope of work."],
  ["Exceeded", "Completed the job as expected with no issues—demonstrating strong professionalism, communication, and execution."],
  ["Met", "Completed the job successfully, but with minor issues or areas for improvement that didn’t affect the outcome."],
  ["Below", "Completed the job, but significant issues affected the experience or required follow-up."],
  ["Far below", "Could not complete the job or the outcome was unacceptable due to major issues."],
];

type Tab = "overview" | "details" | "quotes" | "cos" | "workorders";
type State = { approvedAt: number | null; feedback: Feedback | null; dayOffset: number };
const INITIAL: State = { approvedAt: null, feedback: null, dayOffset: 0 };
const storageKey = (id: number) => `lf-rd-v1:${id}`;

export function loadRequestState(id: number): State {
  try {
    const raw = localStorage.getItem(storageKey(id));
    return raw ? { ...INITIAL, ...JSON.parse(raw) } : INITIAL;
  } catch {
    return INITIAL;
  }
}
/** Only "Ready for Approval" requests have finished work orders to approve. */
export const hasWorkDone = (row: RequestRow) => row.status === "Ready for Approval";

export function RequestDetail({ row, onBack }: { row: RequestRow; onBack: () => void }) {
  const workDone = hasWorkDone(row);
  const [state, setState] = useState<State>(() => loadRequestState(row.id));
  const [tab, setTab] = useState<Tab>(() => (workDone && !loadRequestState(row.id).approvedAt ? "workorders" : "overview"));
  const [modal, setModal] = useState<"approve" | "feedback" | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; text: string }>>([]);
  const toastId = useRef(0);

  useEffect(() => {
    try { localStorage.setItem(storageKey(row.id), JSON.stringify(state)); } catch { /* storage unavailable */ }
  }, [row.id, state]);

  const now = () => Date.now() + state.dayOffset * DAY_MS;
  const approved = state.approvedAt !== null;
  const fb = state.feedback;
  // The 7-day window starts at the first feedback submission; with no feedback yet it starts at approval.
  const windowStart = fb?.submittedAt ?? state.approvedAt;
  const windowOpen = approved && windowStart !== null && now() - windowStart < FEEDBACK_WINDOW_DAYS * DAY_MS;
  const daysLeft = windowStart ? Math.max(0, Math.ceil((windowStart + FEEDBACK_WINDOW_DAYS * DAY_MS - now()) / DAY_MS)) : 0;

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((list) => [...list, { id, text }]);
    setTimeout(() => setToasts((list) => list.filter((item) => item.id !== id)), 6000);
  }, []);

  const approve = () => {
    setState((s) => ({ ...s, approvedAt: Date.now() + s.dayOffset * DAY_MS }));
    toast(`${WORK_ORDERS.length} work orders approved.`);
    setModal("feedback"); // only after Approve, never after closing the approve modal
  };
  const saveFeedback = (draft: FeedbackDraft) => {
    setModal(null);
    if (isBlank(draft)) {
      if (fb) setState((s) => ({ ...s, feedback: null })); // blank = no feedback
      return;
    }
    const t = now();
    setState((s) => ({ ...s, feedback: { ...draft, submittedAt: s.feedback?.submittedAt ?? t, editedAt: t } }));
    toast("Subcontractor feedback saved.");
  };
  const closeModal = useCallback(() => setModal(null), []);
  const openFeedback = () => { if (windowOpen) setModal("feedback"); };
  const rating = RATINGS.find((r) => r.value === fb?.rating);

  let primary: { label: string; onClick: () => void } | null = null;
  if (workDone && !approved) primary = { label: "Approve work", onClick: () => setModal("approve") };
  else if (windowOpen) primary = { label: fb ? "Modify feedback" : "Leave feedback", onClick: openFeedback };

  const badge = approved
    ? <span className="rd-badge rd-badge--green">Approved</span>
    : <span className={`rd-badge rd-badge--${row.tone}`}>{row.status}</span>;

  return (
    <div className="rd">
      <main className="rd-page">
        <div className="rd-top">
          <button type="button" className="rd-back" onClick={onBack}><IconChevronLeft size={20} />Back</button>
          <div className="rd-btn-row">
            <button type="button" className="rd-btn rd-btn--outline"><IconShare size={22} />Share</button>
            <button type="button" className="rd-btn rd-btn--outline"><IconChat size={22} />Messages</button>
            {primary ? <button type="button" className="rd-btn rd-btn--primary" onClick={primary.onClick}>{primary.label}</button> : null}
            <button type="button" className="rd-icon-btn" aria-label="More"><IconMore size={24} /></button>
          </div>
        </div>

        <h1 className="rd-title">RFQ #{row.id} | {row.title}{badge}</h1>
        <div className="rd-meta">
          <span><IconBuilding size={22} />{row.client}</span>
          <span><IconPin size={22} />{row.street ? `${row.street}, ` : ""}{row.place}</span>
        </div>
        <div className="rd-tags">
          <span className="rd-tag">PO Number {row.po}</span>
          <span className="rd-tag">Job ID <b>{row.job}</b></span>
          <span className="rd-tag">Opportunity ID <b>{row.opp}</b></span>
        </div>

        <nav className="rd-tabs" role="tablist">
          {([
            ["overview", "Overview", null],
            ["details", "Request details", null],
            ["quotes", "Quotes", 1],
            ["cos", "Change Orders", workDone ? 1 : 0],
            ["workorders", "Work Orders", workDone ? WORK_ORDERS.length : 0],
          ] as Array<[Tab, string, number | null]>).map(([key, label, count]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "rd-tab is-active" : "rd-tab"} onClick={() => setTab(key)}>
              {label}
              {count !== null ? <span className={key === "workorders" && workDone && !approved ? "rd-count rd-count--primary" : "rd-count"}>{count}</span> : null}
            </button>
          ))}
        </nav>

        {tab === "workorders" ? <WorkOrdersTab workDone={workDone} approved={approved} /> : null}
        {tab === "overview" ? (
          <OverviewTab row={row} approved={approved} ratingPhrase={rating?.phrase ?? null} hasFeedback={!!fb} canModify={windowOpen} onOpenFeedback={openFeedback} />
        ) : null}
        {tab === "details" || tab === "quotes" || tab === "cos" ? <p className="rd-placeholder">Not part of this prototype.</p> : null}
      </main>

      <div className="rd-toasts" aria-live="polite">
        {toasts.map((item) => <div key={item.id} className="rd-toast"><IconCheckCircle size={22} />{item.text}</div>)}
      </div>

      {workDone ? (
        <DemoPanel
          approved={approved} windowOpen={windowOpen} daysLeft={daysLeft} dayOffset={state.dayOffset}
          onAddDay={() => setState((s) => ({ ...s, dayOffset: s.dayOffset + 1 }))}
          onExpire={() => setState((s) => ({ ...s, dayOffset: s.dayOffset + FEEDBACK_WINDOW_DAYS }))}
          onPayment={() => { if (windowOpen) setModal("feedback"); }}
          onReset={() => { setState(INITIAL); setTab("workorders"); setModal(null); setToasts([]); }}
        />
      ) : null}

      {modal === "approve" ? <ApproveModal row={row} onClose={closeModal} onApprove={approve} /> : null}
      {modal === "feedback" ? <FeedbackModal existing={fb} onClose={closeModal} onSave={saveFeedback} /> : null}
    </div>
  );
}

function WorkOrdersTab({ workDone, approved }: { workDone: boolean; approved: boolean }) {
  if (!workDone) return <section><h2 className="rd-section-title">Work Orders</h2><p className="rd-placeholder">No work orders yet.</p></section>;
  const hours = WORK_ORDERS.reduce((sum, w) => sum + w.hours, 0);
  const total = WORK_ORDERS.reduce((sum, w) => sum + w.cost, 0);
  return (
    <section>
      <h2 className="rd-section-title">Work Orders</h2>
      <div className="rd-wo-grid">
        <table className="rd-table">
          <thead><tr><th>Status</th><th>Work Order</th><th>Type</th><th>Provider</th><th>Hours</th><th>Cost</th></tr></thead>
          <tbody>
            {WORK_ORDERS.map((w) => (
              <tr key={w.id}>
                <td>{approved ? <span className="rd-badge rd-badge--green">Approved</span> : <span className="rd-badge rd-badge--blue">Work Done</span>}</td>
                <td><span className="rd-link"># {w.id}</span></td>
                <td>{w.type}</td>
                <td><span className="rd-link">{w.provider}</span></td>
                <td>{w.hours.toFixed(2)}</td>
                <td>{money(w.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="rd-summary">
          <div><span>Hours logged</span><span>{hours.toFixed(2)}</span></div>
          <div><span>Total labor</span><b>{money(total)}</b></div>
          <div><span>Total expenses</span><b>$0.00</b></div>
          <div><span>Total cost</span><b className="rd-green">{money(total)}</b></div>
        </div>
      </div>
    </section>
  );
}

function OverviewTab({ row, approved, ratingPhrase, hasFeedback, canModify, onOpenFeedback }: {
  row: RequestRow; approved: boolean; ratingPhrase: string | null; hasFeedback: boolean; canModify: boolean; onOpenFeedback: () => void;
}) {
  return (
    <section className="rd-overview">
      {approved ? (
        <div className="rd-banner">
          <span className="rd-badge rd-badge--green">Approved</span>
          <div>
            <div className="rd-banner__title">You’ve approved this work - the request is now closed.</div>
            <div>
              Reach out if you have any questions or need anything else.
              {hasFeedback && ratingPhrase ? (
                <> The subcontractor for this project{" "}
                  {canModify ? <button type="button" className="rd-inline-link" onClick={onOpenFeedback}>{ratingPhrase}</button> : <b>{ratingPhrase}</b>}.
                </>
              ) : null}
              {!hasFeedback && canModify ? (
                <> <button type="button" className="rd-inline-link" onClick={onOpenFeedback}>Leave feedback</button> to rate the subcontractor’s performance on this project.</>
              ) : null}
              {hasFeedback && !ratingPhrase ? (
                <> You left private feedback on the subcontractor{canModify ? <> (<button type="button" className="rd-inline-link" onClick={onOpenFeedback}>view</button>)</> : null}.</>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      <div className="rd-ov-grid">
        <div className="rd-ov-col">
          <div className="rd-card">
            <div className="rd-card__head">
              <div><h3 className="rd-card__title">Quote requests</h3><div className="rd-card__sub">Awarded to {SUB}</div></div>
              <button type="button" className="rd-btn rd-btn--outline">View quote</button>
            </div>
            <div className="rd-quote">
              <span className="rd-avatar rd-avatar--green">AC</span>
              <div className="rd-quote__info">
                <div className="rd-quote__name">{SUB}</div>
                <div className="rd-quote__meta">
                  <span><IconPin size={16} />Los Angeles, CA</span>
                  <span><IconPhone size={16} />(602) 333-3333</span>
                  <span><IconMailOutline size={16} />info@acmecorp.com</span>
                  <span><IconCalendar size={16} />Sent 24h ago</span>
                </div>
              </div>
              <span className="rd-badge rd-badge--green">Accepted</span>
              <b className="rd-quote__price">$1,500.00</b>
            </div>
          </div>
          <div className="rd-card">
            <div className="rd-card__head">
              <h3 className="rd-card__title">Documents</h3>
              <div className="rd-btn-row">
                <span className="rd-muted">1 file</span>
                <span className="rd-link-btn"><IconPencil size={20} />Edit</span>
                <button type="button" className="rd-btn rd-btn--outline"><IconDownload size={20} />Download all</button>
              </div>
            </div>
            <div className="rd-doc">Site_survey.pdf</div>
          </div>
        </div>
        <div className="rd-ov-col">
          <div className="rd-po">
            <span className="rd-po__icon"><IconReceipt size={22} /></span>
            <div><div className="rd-po__label">PO Number</div><div>{row.po}</div></div>
            <span className="rd-link-btn rd-po__edit"><IconPencil size={20} />Edit</span>
          </div>
          <div className="rd-card rd-card--side">
            <div className="rd-side-head"><h3 className="rd-card__title rd-card__title--sm">Project overview</h3><span className="rd-link-btn">View details <IconArrowRight size={20} /></span></div>
            <dl className="rd-dl">
              <dt>Buyer</dt><dd>A/V Projects</dd>
              <dt>Client</dt><dd>{row.client}</dd>
              <dt>Address</dt><dd>{row.street ? <>{row.street}<br /></> : null}{row.place}</dd>
              <dt>Schedule</dt><dd>{row.schedule}</dd>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

function DemoPanel({ approved, windowOpen, daysLeft, dayOffset, onAddDay, onExpire, onPayment, onReset }: {
  approved: boolean; windowOpen: boolean; daysLeft: number; dayOffset: number;
  onAddDay: () => void; onExpire: () => void; onPayment: () => void; onReset: () => void;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return <button type="button" className="rd-demo-fab" onClick={() => setOpen(true)}>Demo controls</button>;
  let status = "Work not approved yet";
  if (approved) status = windowOpen ? `Feedback editable for ${daysLeft} more day${daysLeft === 1 ? "" : "s"}` : "Feedback window closed (locked)";
  return (
    <aside className="rd-demo">
      <div className="rd-demo__head"><b>Demo controls</b><button type="button" className="rd-icon-btn" aria-label="Hide demo controls" onClick={() => setOpen(false)}><IconClose size={16} /></button></div>
      <div className="rd-demo__status">{status}{dayOffset > 0 ? <> · +{dayOffset}d simulated</> : null}</div>
      <div className="rd-demo__btns">
        <button type="button" disabled={!windowOpen} onClick={onAddDay}>+1 day</button>
        <button type="button" disabled={!windowOpen} onClick={onExpire}>Skip 7 days</button>
        <button type="button" disabled={!windowOpen} onClick={onPayment} title="Another payment (other work, change order) re-opens the feedback form">New payment</button>
        <button type="button" onClick={onReset}>Reset</button>
      </div>
    </aside>
  );
}

function useEsc(onClose: () => void) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
}

function ApproveModal({ row, onClose, onApprove }: { row: RequestRow; onClose: () => void; onApprove: () => void }) {
  useEsc(onClose);
  const total = WORK_ORDERS.reduce((sum, w) => sum + w.cost, 0);
  return (
    <div className="rd rd-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="rd-modal rd-modal--approve" role="dialog" aria-modal="true" aria-labelledby="rd-approve-title">
        <div className="rd-modal__head">
          <h2 id="rd-approve-title" className="rd-h3">Approve Work Orders for Request #{row.id}</h2>
          <button type="button" className="rd-icon-btn" onClick={onClose} aria-label="Close"><IconClose size={24} /></button>
        </div>
        <div className="rd-modal__body">
          <p className="rd-body-sm">Review what this request will pay before you release it for invoicing.</p>
          <div className="rd-kv">
            <div><div className="rd-kv__label">PO NUMBER</div><div className="rd-kv__value">{row.po}</div></div>
            <div><div className="rd-kv__label">JOB ID</div><div className="rd-kv__value">{row.job}</div></div>
            <div><div className="rd-kv__label">PO TOTAL</div><div className="rd-kv__value">{money(total)}</div></div>
          </div>
          <table className="rd-mini-table">
            <thead><tr><th>Work order</th><th className="rd-r">Original Cost</th><th className="rd-r">Requested Increase</th><th className="rd-r">New Total Cost</th></tr></thead>
            <tbody>
              {WORK_ORDERS.map((w) => (
                <tr key={w.id}><td><span className="rd-link"># {w.id}</span></td><td className="rd-r">{money(w.cost)}</td><td className="rd-r">—</td><td className="rd-r">—</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rd-modal__foot">
          <span />
          <div className="rd-btn-row">
            <button type="button" className="rd-btn rd-btn--outline" onClick={onClose}>Close</button>
            <button type="button" className="rd-btn rd-btn--primary" onClick={onApprove}>Approve Work</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Radio<T extends string>({ name, value, checked, label, onChange }: { name: string; value: T; checked: boolean; label: string; onChange: (v: T) => void }) {
  return (
    <label className="rd-radio">
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      <span className="rd-radio__dot" />
      <span>{label}</span>
    </label>
  );
}

function FeedbackModal({ existing, onClose, onSave }: { existing: Feedback | null; onClose: () => void; onSave: (d: FeedbackDraft) => void }) {
  useEsc(onClose);
  const [draft, setDraft] = useState<FeedbackDraft>(existing ? { rating: existing.rating, notes: existing.notes, firstTimeFix: existing.firstTimeFix } : EMPTY_DRAFT);
  return (
    <div className="rd rd-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="rd-modal rd-modal--feedback" role="dialog" aria-modal="true" aria-labelledby="rd-fb-title">
        <div className="rd-modal__head">
          <h2 id="rd-fb-title" className="rd-h3 rd-h3--icon"><IconLock size={24} />Private Feedback</h2>
          <button type="button" className="rd-icon-btn" onClick={onClose} aria-label="Close"><IconClose size={24} /></button>
        </div>
        <div className="rd-modal__body rd-fb">
          <div className="rd-fb__sub">
            <span className="rd-avatar rd-avatar--sm rd-avatar--blue">AC</span>
            <span className="rd-fb__name">{SUB}</span>
            {existing ? <span className="rd-fb__edited">Edited by you on {formatDate(existing.editedAt)}</span> : null}
          </div>

          <fieldset className="rd-fb__q">
            <legend className="rd-q-label">
              Rate your experience with this subcontractor compared to your expectations
              <span className="rd-info" tabIndex={0} aria-describedby="rd-rating-tip">
                <IconInfo size={16} />
                <span className="rd-tip" id="rd-rating-tip" role="tooltip">
                  <ul>{RATING_TIPS.map(([label, text]) => <li key={label}><b>{label}:</b> {text}</li>)}</ul>
                </span>
              </span>
            </legend>
            <div className="rd-radio-row">
              {RATINGS.map((r) => <Radio key={r.value} name="rating" value={r.value} label={r.label} checked={draft.rating === r.value} onChange={(v) => setDraft({ ...draft, rating: v })} />)}
            </div>
          </fieldset>

          <div className="rd-fb__q">
            <label className="rd-q-label" htmlFor="rd-fb-notes">Notes on {SUB}’s performance</label>
            <textarea id="rd-fb-notes" className="rd-textarea" rows={2} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            <div className="rd-hint">Include any specifics on punctuality, professionalism, ownership, craft, and communication</div>
          </div>

          <fieldset className="rd-fb__q">
            <legend className="rd-q-label">Was the scope completed correctly the first time?</legend>
            <div className="rd-radio-row">
              <Radio name="ftf" value="yes" label="Yes" checked={draft.firstTimeFix === "yes"} onChange={(v) => setDraft({ ...draft, firstTimeFix: v })} />
              <Radio name="ftf" value="no" label="No" checked={draft.firstTimeFix === "no"} onChange={(v) => setDraft({ ...draft, firstTimeFix: v })} />
            </div>
          </fieldset>

          <p className="rd-hint rd-privacy">Feedback is private to your organization and will never be displayed to the subcontractor. You will see feedback as you review subcontractor profiles.</p>
        </div>
        <div className="rd-modal__foot">
          <button type="button" className="rd-btn rd-btn--link" onClick={onClose}>Didn’t work with them</button>
          <div className="rd-btn-row">
            <button type="button" className="rd-btn rd-btn--outline" onClick={onClose}>Close</button>
            <button type="button" className="rd-btn rd-btn--primary" onClick={() => onSave(draft)}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}
