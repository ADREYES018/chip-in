import { useState } from "preact/hooks";

/**
 * Copies a block of plain text. `text` is serialized into the page HTML, so it
 * must never hold bank details or the owner link.
 */
export default function CopyText(
  { text, label, compact = false }: {
    text: string;
    label: string;
    compact?: boolean;
  },
) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
      setTimeout(() => setState("idle"), 1600);
    } catch {
      // Clipboard blocked: show the text so it can be copied by hand.
      setState("failed");
    }
  }

  return (
    <div class="flex flex-col gap-2">
      <button
        type="button"
        class={compact
          ? "inline-flex min-h-[32px] items-center justify-center self-start rounded-full border border-border bg-transparent px-3 py-1 text-[12px] font-bold text-muted transition-colors hover:bg-canvas hover:text-text"
          : "btn btn-primary"}
        onClick={copy}
      >
        <span aria-live="polite">{state === "done" ? "Copied" : label}</span>
      </button>
      {state === "failed"
        ? (
          <textarea
            class="input !text-[13px]"
            rows={8}
            readOnly
            aria-label="Select and copy this text"
            value={text}
            onFocus={(e) => (e.target as HTMLTextAreaElement).select()}
          />
        )
        : null}
    </div>
  );
}
