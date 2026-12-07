import { useEffect, useRef, useState } from "preact/hooks";
import { AVATAR_IDS, avatarSrc } from "../lib/avatars.ts";

interface AvatarPickerProps {
  id: string;
  name: string;
  avatar?: string;
  basePath: string;
  compact?: boolean;
  overlay?: boolean;
}

/** A trigger and an accessible, 1-tap self-posting preset face sheet. */
export default function AvatarPicker(
  { id, name, avatar, basePath, compact = false, overlay = false }:
    AvatarPickerProps,
) {
  const [open, setOpen] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const selected = avatar ?? "";

  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dataRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onPickFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    setUploadError("");
    setUploading(true);
    try {
      const bitmap = await createImageBitmap(file);
      const size = 160;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      const side = Math.min(bitmap.width, bitmap.height);
      const sx = (bitmap.width - side) / 2;
      const sy = (bitmap.height - side) / 2;
      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
      bitmap.close?.();
      let dataUrl = canvas.toDataURL("image/webp", 0.8);
      if (!dataUrl.startsWith("data:image/webp")) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      }
      if (dataUrl.length > 60000) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.65);
      }
      if (dataRef.current && formRef.current) {
        dataRef.current.value = dataUrl;
        formRef.current.submit();
      }
    } catch {
      setUploading(false);
      setUploadError("Could not read that photo. Try another image.");
    }
  }

  // showModal puts the sheet in the top layer, so no tile or tab bar can sit
  // over it. Escape closes it natively.
  useEffect(() => {
    if (!open) return;
    const dlg = dialog.current;
    dlg?.showModal();
    if (selected) {
      const tile = dlg?.querySelector<HTMLElement>(
        '[data-face-tile][aria-pressed="true"]',
      );
      tile?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    }
  }, [open]);

  return (
    <>
      <button
        type="button"
        class={overlay
          ? "absolute inset-0 z-10 cursor-pointer rounded-[inherit] bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          : compact
          ? "btn btn-secondary min-h-11 px-3 text-[13px]"
          : "btn btn-secondary"}
        aria-label={overlay ? `Choose ${name}'s face` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {overlay ? null : "Change face"}
      </button>
      {open && (
        <dialog
          ref={dialog}
          class="anim-pop overscroll-contain mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[24px] bg-surface p-5 pb-0 text-text shadow-card backdrop:bg-header/70 sm:mb-auto sm:rounded-[24px]"
          aria-labelledby={`avatar-title-${id}`}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div class="sticky top-0 z-10 -mx-5 -mt-5 mb-4 flex items-start justify-between gap-3 border-b border-border/60 bg-surface/95 px-5 pt-5 pb-3 backdrop-blur-md">
            <div>
              <h2
                id={`avatar-title-${id}`}
                class="text-[19px] font-extrabold"
              >
                Choose {name}'s face
              </h2>
              <p class="mt-1 text-[13px] text-muted">
                Pick a face or use initials.
              </p>
            </div>
            <button
              type="button"
              class="icon-btn"
              aria-label="Close face picker"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <form ref={formRef} method="post" action={basePath}>
            <input type="hidden" name="action" value="set-avatar" />
            <input type="hidden" name="personId" value={id} />
            <input ref={dataRef} type="hidden" name="avatarData" value="" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              class="sr-only"
              onChange={onPickFile}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              class="btn btn-secondary mb-3 w-full"
            >
              {uploading ? "Uploading photo..." : "Upload your own photo"}
            </button>
            {uploadError
              ? (
                <p class="mb-3 text-[13px] font-bold text-negative">
                  {uploadError}
                </p>
              )
              : null}
            <div class="grid grid-cols-4 gap-2">
              {AVATAR_IDS.map((face) => (
                <button
                  key={face}
                  type="submit"
                  name="avatar"
                  value={face}
                  data-face-tile=""
                  class={`tile aspect-square min-h-0 p-1 ${
                    selected === face ? "ring-2 ring-green" : ""
                  }`}
                  aria-pressed={selected === face ? "true" : "false"}
                  aria-label={`Face ${face}`}
                >
                  <img
                    src={avatarSrc(face)}
                    alt=""
                    width="96"
                    height="96"
                    loading="lazy"
                    class="h-full w-full rounded-full object-cover"
                  />
                  <span class="check-badge" aria-hidden="true">✓</span>
                </button>
              ))}
            </div>
            <div class="sticky bottom-0 -mx-5 mt-3 border-t border-border/60 bg-surface/95 px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-md">
              <button
                type="submit"
                name="avatar"
                value=""
                class={`btn btn-secondary w-full ${
                  selected === "" ? "border-green" : ""
                }`}
                aria-pressed={selected === "" ? "true" : "false"}
              >
                Use initials
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
