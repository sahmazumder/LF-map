import { useCallback, useEffect, useRef, useState } from "react";

/** Subs load 10 at a time per segment (Local and Other load independently). */
export const BATCH_SIZE = 10;
/** Prototype stand-in for the server round trip, so the loading state is visible. */
const LOAD_DELAY_MS = 700;

/**
 * Infinite scroll for one segment. Starts with one batch; when the sentinel after the last loaded row scrolls
 * into view, the next batch loads. `resetKey` (search, tab, filters, view context) starts over at one batch.
 */
export function useBatches(total: number, resetKey: string) {
  const [shown, setShown] = useState(Math.min(BATCH_SIZE, total));
  const [loading, setLoading] = useState(false);
  const timer = useRef(0);
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    window.clearTimeout(timer.current);
    setLoading(false);
    setShown(Math.min(BATCH_SIZE, total));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => { setShown((current) => Math.min(Math.max(current, Math.min(BATCH_SIZE, total)), total)); }, [total]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const loadMore = useCallback(() => {
    if (loading) return;
    setLoading(true);
    timer.current = window.setTimeout(() => {
      setShown((current) => Math.min(current + BATCH_SIZE, total));
      setLoading(false);
    }, LOAD_DELAY_MS);
  }, [loading, total]);

  /** Load at once (no delay) up to and including row `index`, e.g. when a pin for an unloaded row is clicked. */
  const ensure = useCallback((index: number) => {
    if (index < 0) return;
    window.clearTimeout(timer.current);
    setLoading(false);
    setShown((current) => Math.min(total, Math.max(current, Math.ceil((index + 1) / BATCH_SIZE) * BATCH_SIZE)));
  }, [total]);

  const sentinel = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    observer.current = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    }, { rootMargin: "0px 0px 80px 0px" });
    observer.current.observe(node);
  }, [loadMore]);

  const remaining = total - shown;
  return { shown, loading, remaining, sentinel, ensure, next: Math.min(BATCH_SIZE, remaining) };
}

/** Skeleton row plus "Loading N more subcontractors" (Figma: long list, loading). Invisible sentinel when idle. */
export function BatchFooter({ batch, compact = false }: { batch: ReturnType<typeof useBatches>; compact?: boolean }) {
  if (batch.remaining <= 0) return null;
  return (
    <div className={`batch-footer${compact ? " batch-footer--compact" : ""}`} ref={batch.sentinel} aria-live="polite">
      {batch.loading ? (
        <>
          <div className="skeleton-row" aria-hidden="true">
            <i className="sk sk--box" /><i className="sk sk--avatar" />
            <span className="sk-col"><i className="sk sk--w120" /><i className="sk sk--w90" /></span>
            {compact ? null : (<>
              <span className="sk-col"><i className="sk sk--w100" /><i className="sk sk--w64" /></span>
              <span className="sk-col"><i className="sk sk--w140" /><i className="sk sk--w20" /></span>
              <span className="sk-col"><i className="sk sk--w64" /><i className="sk sk--w28" /></span>
              <span className="sk-col"><i className="sk sk--w64" /><i className="sk sk--w28" /></span>
            </>)}
          </div>
          <div className="batch-footer__status"><span className="spinner" aria-hidden="true" />Loading {batch.next} more {batch.next === 1 ? "subcontractor" : "subcontractors"}</div>
        </>
      ) : <div className="batch-footer__idle" />}
    </div>
  );
}
