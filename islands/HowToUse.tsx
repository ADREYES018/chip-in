import { useEffect, useRef, useState } from "preact/hooks";

interface Step {
  title: string;
  body: string;
  selector: string;
  fallbackSelector?: string;
}

const STEPS: Step[] = [
  {
    title: "1. Pick your face",
    body:
      "Tap your face here so Chip In knows who you are. Only you can mark payments to you as paid.",
    selector: '[data-tour="identity"]',
    fallbackSelector: "header h1",
  },
  {
    title: "2. Add & edit bills",
    body:
      "Tap + to log who paid and how it splits. Your name is picked by default, and you can edit bills you added.",
    selector: 'a[href$="/add"]',
    fallbackSelector: ".tabbar",
  },
  {
    title: "3. Receipts & Mark paid",
    body:
      "Open Receipts for your itemised share and Copy IBAN. When someone pays you, tap Mark paid (with 3s Undo).",
    selector: 'a[href*="tab=receipts"]',
    fallbackSelector: ".tabbar",
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * Top-right `?` button that launches an interactive 3-step spotlight tour
 * inside the browser's Top Layer (`<dialog>.showModal()`) so no sticky bar or
 * overlapping card can paint over the coachmark.
 */
export default function HowToUse() {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [winH, setWinH] = useState(700);
  const dialogRef = useRef<HTMLDialogElement>(null);

  function close() {
    setOpen(false);
    setStepIndex(0);
    setRect(null);
  }

  useEffect(() => {
    if (!open) return;
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const step = STEPS[stepIndex];
    const el = document.querySelector<HTMLElement>(step.selector) ??
      (step.fallbackSelector
        ? document.querySelector<HTMLElement>(step.fallbackSelector)
        : null);

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el) {
      el.scrollIntoView({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
    }

    const measure = () => {
      setWinH(globalThis.innerHeight);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      setRect({
        top: Math.max(8, r.top - pad),
        left: Math.max(8, r.left - pad),
        width: Math.min(globalThis.innerWidth - 16, r.width + pad * 2),
        height: r.height + pad * 2,
      });
    };

    measure();
    const t1 = setTimeout(measure, 180);
    const t2 = setTimeout(measure, 360);
    globalThis.addEventListener("scroll", measure, { passive: true });
    globalThis.addEventListener("resize", measure, { passive: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setStepIndex((i) => (i < STEPS.length - 1 ? i + 1 : i));
      }
      if (e.key === "ArrowLeft") {
        setStepIndex((i) => (i > 0 ? i - 1 : i));
      }
    };
    globalThis.addEventListener("keydown", onKey);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      globalThis.removeEventListener("scroll", measure);
      globalThis.removeEventListener("resize", measure);
      globalThis.removeEventListener("keydown", onKey);
    };
  }, [open, stepIndex]);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const placeAbove = rect ? rect.top > winH * 0.52 : false;

  const cardTop = rect
    ? placeAbove
      ? Math.max(16, rect.top - 220)
      : Math.min(winH - 230, rect.top + rect.height + 14)
    : undefined;

  return (
    <>
      <button
        type="button"
        aria-label="How to use Chip In"
        title="How to use Chip In"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setStepIndex(0);
          setOpen(true);
        }}
        class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-on-header-muted/40 text-[15px] font-extrabold text-on-header transition-transform active:scale-95 hover:bg-on-header/10"
      >
        ?
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby="how-to-title"
          onClose={close}
          class="fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-transparent"
        >
          {/* Click anywhere on the dimmed area to dismiss */}
          <div
            class="fixed inset-0"
            style={{ background: "transparent" }}
            onClick={close}
          />

          {/* Spotlight cutout ring */}
          {rect
            ? (
              <div
                aria-hidden="true"
                class="fixed rounded-[18px] border-2 border-accent pointer-events-none"
                style={{
                  top: `${rect.top}px`,
                  left: `${rect.left}px`,
                  width: `${rect.width}px`,
                  height: `${rect.height}px`,
                  boxShadow:
                    "0 0 0 9999px color-mix(in srgb, var(--color-header) 66%, transparent)",
                  transition: `all 280ms ${EASE}`,
                }}
              />
            )
            : (
              <div
                aria-hidden="true"
                class="fixed inset-0 pointer-events-none"
                style={{
                  background:
                    "color-mix(in srgb, var(--color-header) 66%, transparent)",
                }}
              />
            )}

          {/* Anchored coachmark card */}
          <div
            class="fixed inset-x-0 mx-auto w-[calc(100%-28px)] max-w-[400px] rounded-[22px] border border-border bg-surface p-4 text-text shadow-card"
            style={{
              top: cardTop !== undefined ? `${cardTop}px` : "50%",
              transform: cardTop !== undefined ? "none" : "translateY(-50%)",
              transition: `top 280ms ${EASE}`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between gap-3">
              <span class="rounded-full bg-green-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-positive">
                Step {stepIndex + 1} of {STEPS.length}
              </span>
              <button
                type="button"
                class="inline-flex h-8 w-8 items-center justify-center rounded-full text-[18px] font-bold text-muted hover:bg-canvas hover:text-text"
                aria-label="Close guide"
                onClick={close}
              >
                ×
              </button>
            </div>

            <h2 id="how-to-title" class="mt-2.5 text-[18px] font-extrabold">
              {step.title}
            </h2>
            <p class="mt-1.5 text-[14px] leading-relaxed text-muted">
              {step.body}
            </p>

            <div class="mt-4 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5" aria-hidden="true">
                {STEPS.map((s, i) => (
                  <span
                    key={s.title}
                    class={`h-1.5 rounded-full transition-all ${
                      i === stepIndex ? "w-5 bg-accent" : "w-1.5 bg-border"
                    }`}
                  />
                ))}
              </div>
              <div class="flex items-center gap-2">
                {stepIndex > 0
                  ? (
                    <button
                      type="button"
                      class="btn btn-secondary min-h-[38px] px-3 text-[13px]"
                      onClick={() => setStepIndex((i) => i - 1)}
                    >
                      Back
                    </button>
                  )
                  : null}
                <button
                  type="button"
                  class="btn btn-primary min-h-[38px] px-4 text-[13px]"
                  onClick={() => {
                    if (isLast) close();
                    else setStepIndex((i) => i + 1);
                  }}
                >
                  {isLast ? "Done" : "Next"}
                </button>
              </div>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
