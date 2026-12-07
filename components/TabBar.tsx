export type Tab = "balances" | "receipts" | "people";

const LABELS: Record<Tab, string> = {
  balances: "Bills",
  receipts: "Receipts",
  people: "People",
};

// Stroke-based icons, 2px stroke, currentColor, 20x20 viewbox to match the
// rest of the flat/no-fill system.
function TabIcon({ tab }: { tab: Tab }) {
  switch (tab) {
    case "balances":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="6" cy="6" r="3.5" />
          <circle cx="14" cy="14" r="3.5" />
          <path d="M8.8 8.8 11.2 11.2" />
        </svg>
      );
    case "receipts":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M5 2.5h10v15l-2.5-1.5L10 17.5l-2.5-1.5L5 17.5z" />
          <path d="M7.5 7h5M7.5 10.5h5M7.5 14h3" />
        </svg>
      );
    case "people":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="7" cy="6.5" r="2.5" />
          <path d="M2.5 17c0-3 2-4.8 4.5-4.8s4.5 1.8 4.5 4.8" />
          <circle cx="14.5" cy="7.5" r="2" />
          <path d="M12.8 12.6c2-.2 3.7 1.4 3.7 4.4" />
        </svg>
      );
  }
}

/**
 * Fixed bottom nav, with the add-bill button riding above its right end.
 * Plain anchors with a `?tab=` query param, no island and no client router, so
 * it works even if JS never loads. Pages read the query param server-side to
 * decide which panel to render.
 */
export default function TabBar(
  { active, basePath, tabs, addHref }: {
    active: Tab;
    basePath: string;
    tabs: Tab[];
    /** Omit when there is nobody to split with yet. */
    addHref?: string;
  },
) {
  return (
    <nav class="tabbar z-10">
      {tabs.map((tab) => (
        <a
          key={tab}
          href={`${basePath}?tab=${tab}`}
          class={`tab ${tab === active ? "tab-on" : ""}`}
          aria-current={tab === active ? "page" : undefined}
        >
          <TabIcon tab={tab} />
          <span>{LABELS[tab]}</span>
        </a>
      ))}
      {addHref
        ? (
          <a
            href={addHref}
            class="fab ml-1 h-16 w-16 self-start border-4 border-canvas"
            aria-label="Add bill"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </a>
        )
        : null}
    </nav>
  );
}
