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
    <div class="flex min-w-0 items-center justify-between gap-2">
      <p class="min-w-0 truncate text-[13px] font-bold text-muted">
        Pay {accountName || "by bank transfer"}
      </p>
      <button
        type="button"
        class="btn btn-secondary shrink-0 px-4 text-[13px]"
        disabled={state === "busy"}
        onClick={copy}
        aria-label={`Copy IBAN for ${accountName || "this person"}`}
      >
        <span aria-live="polite">
          {state === "done"
            ? "Copied"
            : state === "failed"
            ? "Could not copy"
            : "Copy IBAN"}
        </span>
      </button>
    </div>
  );
}
