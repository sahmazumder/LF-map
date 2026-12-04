import { useState } from "react";
import { createPortal } from "react-dom";
import type { Vendor } from "./data";
import { office } from "./mapData";

const assets = "/assets";
const icons = { nationwide: `${assets}/1adb2.svg`, travels: `${assets}/ebcd4.svg` };

/** Tooltip copy (Figma: Subs signal badges, Coverage). No project in this flow yet, so travel distance is from the buyer's office. */
export function signalTip(vendor: Vendor) {
  if (vendor.signal === "nationwide") return "Works nationwide";
  const miles = vendor.location.split(" · ")[1];
  return miles ? `Travels: ${miles} from ${office.phrase}` : "Travels to site";
}

/** Coverage badge after the sub's name. Hover or keyboard focus shows a tooltip above it. */
export function SignalBadge({ vendor }: { vendor: Vendor }) {
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  if (!vendor.signal) return null;
  const text = signalTip(vendor);
  const show = (event: React.SyntheticEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTip({ x: rect.left + rect.width / 2, y: rect.top });
  };
  return (
    <span
      className="signal-badge"
      tabIndex={0}
      aria-label={text}
      onMouseEnter={show}
      onFocus={show}
      onMouseLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
    >
      <img className="icon signal" src={vendor.signal === "travels" ? icons.travels : icons.nationwide} alt="" />
      {tip ? createPortal(<span className="signal-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>{text}</span>, document.body) : null}
    </span>
  );
}
