import { useState } from "preact/hooks";

/**
 * Copies a payee's IBAN without ever displaying it.
 *
 * The number is not part of the page payload: island props get serialized into
 * the initial HTML, so passing it here would put it in the page source. It is
 * fetched from /api/<key>/iban only when someone taps copy.
 */
export default function CopyIban(
  { accountName, lookupKey, personId }: {
    accountName: string | null;
    lookupKey: string;
    personId: string;
  },
) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">(
    "idle",
  );

  async function copy() {
    setState("busy");
    try {
      const res = await fetch(
        `/api/${lookupKey}/iban?person=${encodeURIComponent(personId)}`,
      );
      if (!res.ok) throw new Error("lookup failed");
      const { iban } = await res.json() as { iban: string };
      await navigator.clipboard.writeText(iban);
      setState("done");
      setTimeout(() => setState("idle"), 1600);
    } catch {
      // Either the lookup failed or the clipboard is blocked (insecure context,
      // denied permission). Nothing useful to fall back to when the whole point
      // is not rendering the number, so just say so.
      setState("failed");
      setTimeout(() => setState("idle"), 2400);
    }
  }

  return (
    <div class="flex min-w-0 flex-1 items-center justify-between gap-2">
      <p class="min-w-0 truncate text-[13px] font-bold text-muted">
        {state === "failed"
          ? "Could not copy"
          : `Pay ${accountName || "by bank transfer"}`}
      </p>
      <button
        type="button"
        class="icon-btn shrink-0"
        disabled={state === "busy"}
        onClick={copy}
        aria-label={`Copy IBAN for ${accountName || "this person"}`}
        title="Copy IBAN"
      >
        {state === "done"
          ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )
          : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </svg>
          )}
      </button>
    </div>
  );
}
