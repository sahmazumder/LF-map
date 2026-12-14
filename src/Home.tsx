import { useEffect, useState } from "react";
import App from "./App";
import { ICON, svg } from "./icons";
import { NewRequest } from "./NewRequest";
import { RequestDetail, loadRequestState, type RequestRow } from "./RequestDetail";

/** Prototype home (Figma: Requests dashboard). "Browse subcontractors" opens the sub list as a full page modal. */
const REQUESTS: Array<RequestRow & { msg: string; unread: boolean; who: string; color: string }> = [
  { id: 5600, title: "Arena Audio Upgrade", job: 222, opp: 888, msg: "1 message", unread: false, who: "MI", color: "#13AEAC", status: "Ready for Approval", tone: "orange", client: "Walmart", street: "1234 Elm St.", place: "Los Angeles, CA 90210", schedule: "Flexible schedule", po: 5618 },
  { id: 5601, title: "Conference Room AV", job: 258, opp: 628, msg: "6 new messages", unread: true, who: "SC", color: "#F16A22", status: "Quote Accepted", tone: "green", client: "Globex Industries", place: "Denver, CO 80203", schedule: "T/Th/F after 3PM only", po: 5742 },
  { id: 5602, title: "Lobby Digital Signage", job: 273, opp: 643, msg: "3 messages", unread: false, who: "JD", color: "#F16A22", status: "Quote Received", tone: "green", client: "Initech Systems", place: "Portland, OR 97205", schedule: "M/W/F after 6PM only", po: 5896 },
  { id: 5603, title: "Campus Security System", job: 286, opp: 659, msg: "5 new messages", unread: true, who: "AK", color: "#454E6E", status: "Ready for Approval", tone: "orange", client: "Soylent Corp", place: "Raleigh, NC 27601", schedule: "M/T/Th after 4PM only", po: 6031 },
  { id: 5604, title: "Theater Lighting Setup", job: 304, opp: 672, msg: "2 new messages", unread: true, who: "PS", color: "#7D88A1", status: "Ready for Approval", tone: "orange", client: "Umbrella Corp", place: "Madison, WI 53703", schedule: "W/Th/F after 5PM only", po: 6175 },
  { id: 5605, title: "Office Network Upgrade", job: 319, opp: 685, msg: "7 messages", unread: false, who: "LM", color: "#C4CAD4", status: "Quote Accepted", tone: "green", client: "Massive Dynamic", place: "Boise, ID 83702", schedule: "T/W/F after 2PM only", po: 6289 },
  { id: 5606, title: "Retail Display System", job: 337, opp: 701, msg: "4 messages", unread: false, who: "NR", color: "#13AEAC", status: "Submitted", tone: "blue", client: "Stark Industries", place: "Tampa, FL 33602", schedule: "M/Th/F after 7PM only", po: 6413 },
  { id: 5607, title: "Hotel Meeting Room AV", job: 352, opp: 718, msg: "9 messages", unread: false, who: "BT", color: "#F16A22", status: "Quote Accepted", tone: "green", client: "Wayne Enterprises", place: "Phoenix, AZ 85004", schedule: "M/T/F after 6PM only", po: 6570 },
];
const STATUS_TABS: Array<[string, number]> = [["All active", 55], ["Quote requested", 13], ["Quote received", 14], ["Quote accepted", 16], ["Payment requested", 12]];

export default function Home() {
  const [browsing, setBrowsing] = useState(() => sessionStorage.getItem("browse-open") === "1");
  const [page, setPage] = useState<"requests" | "new" | "detail">(() => {
    const saved = sessionStorage.getItem("home-page");
    return saved === "new" || saved === "detail" ? saved : "requests";
  });
  const [openId, setOpenId] = useState<number | null>(() => Number(sessionStorage.getItem("home-request")) || null);
  const openRow = REQUESTS.find((row) => row.id === openId);
  useEffect(() => { sessionStorage.setItem("home-page", page); window.scrollTo(0, 0); }, [page]);
  useEffect(() => { sessionStorage.setItem("home-request", openId ? String(openId) : ""); }, [openId]);
  const openRequest = (id: number) => (event: React.MouseEvent) => { event.preventDefault(); setOpenId(id); setPage("detail"); };
  useEffect(() => {
    sessionStorage.setItem("browse-open", browsing ? "1" : "0");
    document.body.style.overflow = browsing ? "hidden" : "";
  }, [browsing]);

  return (
    <>
      <div className="home" aria-hidden={browsing}>
        <nav className="topnav">
          <span className="topnav__logo" aria-label="LaborFlex"><svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M32 0H3.16291C1.41638 0 0 1.41372 0 3.15753V28.8425C0 30.5863 1.41638 32 3.16291 32H12.9757V21.496H22.1607V10.9498H32V0Z" fillRule="evenodd" clipRule="evenodd" fill="#F16A22" /><path d="M12.9766 23.8086C12.9766 23.8086 9.71588 21.677 1.63965 21.5488V21.4951H12.9766V23.8086ZM22.1611 15.2061C22.1356 15.1788 18.1979 11.0029 1.63672 11.0029V10.9492H22.1611V15.2061Z" fill="#D04D0B" /></svg></span>
          <span className="topnav__icon topnav__divider">{svg(ICON.plus)}</span>
          <span className="topnav__icon">{svg(ICON.search)}</span>
          {["Work", "Workforce", "Manage", "Insights"].map((item) => <a key={item} className="topnav__link" href="#" onClick={(event) => event.preventDefault()}>{item}</a>)}
          <span className="topnav__spacer" />
          <span className="topnav__balance">{svg(ICON.dollar, 22)}0.00</span>
          <span className="topnav__icon topnav__divider">{svg(ICON.help)}</span>
          <span className="topnav__icon">{svg(ICON.mail)}</span>
          <span className="topnav__icon">{svg(ICON.bell)}</span>
          <span className="topnav__icon">{svg(ICON.user)}</span>
        </nav>
        <header className="home-header">
          <span className="home-header__brand">LaborFlex</span>
          {page === "requests" ? <a className="home-header__feedback" href="#" onClick={(event) => event.preventDefault()}>Share Feedback {svg(ICON.megaphone, 22)}</a> : null}
          <span className="topnav__spacer" />
          <span className="home-chip">A/V Quoting {svg(ICON.x, 14)}</span>
          {page === "requests" ? <button type="button" className="home-btn home-btn--outline" onClick={() => setBrowsing(true)}>Browse subcontractors</button> : null}
          <button type="button" className="home-btn home-btn--primary" onClick={() => setPage("new")}>{svg(ICON.plus, 20)}New request</button>
          <span className="topnav__icon">{svg(ICON.gear)}</span>
        </header>
        {page === "detail" && openRow ? <RequestDetail key={openRow.id} row={openRow} onBack={() => setPage("requests")} /> : page === "new" ? <NewRequest onExit={() => setPage("requests")} /> : <section className="home-body">
          <div className="home-toolbar">
            <div className="home-scopes">{["My Requests", "My Office", "My Company", "Inactive Requests"].map((scope, index) => <span key={scope} className={index === 0 ? "is-active" : ""}>{scope}</span>)}</div>
            <label className="home-search">{svg(ICON.search)}<input placeholder="Search by Request ID, Title, Client, PO..." aria-label="Search requests" /></label>
            <button type="button" className="home-btn home-btn--outline home-btn--gray">{svg(ICON.filter)}Filter</button>
          </div>
          <div className="home-tabs" role="tablist">{STATUS_TABS.map(([label, count], index) => <span key={label} role="tab" aria-selected={index === 0} className={index === 0 ? "is-active" : ""}>{label} <i>{count}</i></span>)}</div>
          <table className="home-table">
            <thead><tr><th>ID</th><th>Request</th><th>Message</th><th>Status</th><th>Client</th><th>Schedule</th><th>PO #</th></tr></thead>
            <tbody>
              {REQUESTS.map((row) => {
                const approved = loadRequestState(row.id).approvedAt !== null;
                return (
                <tr key={row.id}>
                  <td><a href="#" onClick={openRequest(row.id)}>{row.id}</a></td>
                  <td><a href="#" onClick={openRequest(row.id)}>{row.title}</a><div className="home-ids"><span>Job ID: {row.job}</span><span>Opportunity ID: {row.opp}</span></div></td>
                  <td><span className={row.unread ? "home-msg is-unread" : "home-msg"}>{row.msg}</span><div className="home-ago"><i style={{ background: row.color }}>{row.who}</i>· 21 hr ago</div></td>
                  <td>{approved ? <span className="home-status home-status--green">Approved</span> : <span className={`home-status home-status--${row.tone}`}>{row.status}</span>}</td>
                  <td><strong>{row.client}</strong><small>{row.place}</small></td>
                  <td>{row.schedule}</td>
                  <td>{row.po}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </section>}
      </div>
      {browsing ? (
        <div className="browse-modal" role="dialog" aria-modal="true" aria-label="Subcontractors">
          <App onClose={() => setBrowsing(false)} />
        </div>
      ) : null}
    </>
  );
}
