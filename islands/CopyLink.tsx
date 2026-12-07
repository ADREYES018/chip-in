import { useState } from "preact/hooks";

export default function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable; the input below is selectable as a fallback.
    }
  }

  return (
    <div class="flex flex-col gap-2 sm:flex-row">
      <input
        id="share-url"
        class="input mono !text-[13px]"
        readOnly
        value={url}
        onClick={(e) => (e.target as HTMLInputElement).select()}
      />
      <button type="button" class="btn btn-primary shrink-0" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
