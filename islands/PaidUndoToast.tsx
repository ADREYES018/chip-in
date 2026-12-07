import { useEffect, useState } from "preact/hooks";

export interface PaidUndoToastProps {
  settlementId: string;
  fromName: string;
  toName: string;
  amountText: string;
  postTo: string;
  canUndo: boolean;
}

const DURATION_MS = 3000;

/**
 * Interactive 3-second Undo banner shown right after a payment is recorded.
 * Props are strictly primitive strings and a boolean so no sensitive group or
 * person data is serialized into the page HTML.
 */
export default function PaidUndoToast(
  { settlementId, fromName, toName, amountText, postTo, canUndo }:
    PaidUndoToastProps,
) {
  const [remainingMs, setRemainingMs] = useState(DURATION_MS);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const reducedMotion = globalThis.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      let current = DURATION_MS;
      const id = setInterval(() => {
        current -= 1000;
        if (current <= 0) {
          clearInterval(id);
          setRemainingMs(0);
          setDismissed(true);
        } else {
          setRemainingMs(current);
        }
      }, 1000);
      return () => clearInterval(id);
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.max(0, DURATION_MS - (now - start));
      setRemainingMs(next);
      if (next <= 0) {
        setDismissed(true);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [settlementId]);

  if (dismissed) return null;

  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / DURATION_MS) * 100),
  );

  return (
    <div
      role="status"
      aria-live="polite"
      class="anim-slide-in overflow-hidden rounded-card border-2 border-green/40 bg-green-soft p-3.5"
    >
      <div class="flex items-center gap-3">
        <span
          aria-label="Paid"
          class="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full border-2 border-green bg-surface text-[11px] font-extrabold leading-none tracking-wider text-positive -rotate-6 motion-reduce:rotate-0"
        >
          PAID
        </span>
        <p class="min-w-0 flex-1 break-words text-[14px] font-extrabold leading-snug text-text">
          {fromName} paid {toName} ·{" "}
          <span class="mono whitespace-nowrap">AED {amountText}</span>
        </p>
        {canUndo
          ? (
            <form method="post" action={postTo} class="shrink-0">
              <input type="hidden" name="action" value="unsettle" />
              <input type="hidden" name="settlementId" value={settlementId} />
              <button
                type="submit"
                class="btn min-h-[44px] bg-green px-3.5 text-[13px] font-extrabold text-on-green"
              >
                Undo ({secondsLeft}s)
              </button>
            </form>
          )
          : null}
      </div>
      <div
        class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-green/15"
        aria-hidden="true"
      >
        <div
          class="h-full bg-green"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
