// Import CSS files here for hot module reloading to work.
import "./assets/styles.css";

let scrollPolishInitialized = false;

function initScrollPolish(): void {
  if (typeof document === "undefined" || scrollPolishInitialized) return;
  scrollPolishInitialized = true;

  const prefersReducedMotion = (): boolean =>
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const updateStripFade = (el: HTMLElement): void => {
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    const next = left && right
      ? "both"
      : left
      ? "left"
      : right
      ? "right"
      : "none";
    if (el.dataset.fade !== next) {
      el.dataset.fade = next;
    }
  };

  const centerActiveStripItem = (el: HTMLElement): void => {
    if (el.scrollWidth <= el.clientWidth) return;
    const active = el.querySelector<HTMLElement>(
      '.strip-item[aria-current="page"]',
    );
    if (!active) return;
    const elRect = el.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const targetLeft = el.scrollLeft + (activeRect.left - elRect.left) +
      activeRect.width / 2 - el.clientWidth / 2;
    el.scrollTo({
      left: Math.max(0, Math.min(targetLeft, el.scrollWidth - el.clientWidth)),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const boundStrips = new WeakSet<HTMLElement>();
  const resizeObserver = typeof ResizeObserver !== "undefined"
    ? new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target instanceof HTMLElement) {
          updateStripFade(entry.target);
        }
      }
    })
    : null;

  const observedHeaders = new WeakSet<Element>();
  const headerObserver = typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting && entry.boundingClientRect.bottom < 0) {
            document.documentElement.setAttribute("data-header-scrolled", "1");
          } else {
            document.documentElement.removeAttribute("data-header-scrolled");
          }
        }
      },
      { rootMargin: "-24px 0px 0px 0px", threshold: [0, 0.15] },
    )
    : null;

  const scan = (): void => {
    for (const el of document.querySelectorAll<HTMLElement>(".strip")) {
      updateStripFade(el);
      if (!boundStrips.has(el)) {
        boundStrips.add(el);
        el.addEventListener("scroll", () => updateStripFade(el), {
          passive: true,
        });
        resizeObserver?.observe(el);
        centerActiveStripItem(el);
      }
    }

    const header = document.querySelector(".ink-header");
    if (header && headerObserver && !observedHeaders.has(header)) {
      observedHeaders.add(header);
      headerObserver.observe(header);
    }
  };

  scan();
  queueMicrotask(scan);

  if (typeof MutationObserver !== "undefined" && document.body) {
    let scheduled = false;
    const mo = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  globalThis.addEventListener("pageshow", () => {
    scan();
    for (const el of document.querySelectorAll<HTMLElement>(".strip")) {
      centerActiveStripItem(el);
    }
  });
}

initScrollPolish();
