/**
 * Clear status stamps used across Balances, SettledList, and BillsPanel.
 * Uses only theme design tokens from assets/styles.css.
 */
export default function StatusStamp(
  { status, size = "md", animate = false }: {
    status: "paid" | "unpaid" | "owed" | "none";
    size?: "sm" | "md";
    animate?: boolean;
  },
) {
  if (status === "paid") {
    const dims = size === "sm" ? "h-10 w-10" : "h-12 w-12";
    return (
      <span
        aria-label="Paid"
        class={`relative inline-flex shrink-0 select-none items-center justify-center rounded-full border-2 border-green bg-green-soft text-positive -rotate-6 motion-reduce:rotate-0 ${dims} ${
          animate ? "anim-pop" : ""
        }`}
      >
        <span
          class="pointer-events-none absolute inset-1 rounded-full border border-dashed border-green/40"
          aria-hidden="true"
        />
        <span class="text-[11px] font-extrabold leading-none tracking-wider">
          PAID
        </span>
      </span>
    );
  }

  if (status === "unpaid") {
    return (
      <span class="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-coral/50 bg-coral-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-negative">
        <span
          class="h-1.5 w-1.5 rounded-full bg-coral"
          aria-hidden="true"
        />
        NOT PAID
      </span>
    );
  }

  if (status === "owed") {
    return (
      <span class="inline-flex shrink-0 items-center rounded-full border border-green/40 bg-green-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-positive">
        OWED
      </span>
    );
  }

  return (
    <span class="inline-flex shrink-0 items-center rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-muted">
      No bills
    </span>
  );
}
