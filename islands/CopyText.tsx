import { useState } from "preact/hooks";

/**
 * Copies a block of plain text. `text` is serialized into the page HTML, so it
 * must never hold bank details or the owner link.
 */
export default function CopyText(
  { text, label }: { text: string; label: string },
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
      <button type="button" class="btn btn-primary" onClick={copy}>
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
