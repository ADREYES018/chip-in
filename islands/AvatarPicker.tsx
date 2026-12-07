import { useEffect, useRef, useState } from "preact/hooks";
import { AVATAR_IDS, avatarSrc } from "../lib/avatars.ts";

interface AvatarPickerProps {
  id: string;
  name: string;
  avatar?: string;
  basePath: string;
  compact?: boolean;
}

/** A small trigger and an accessible, self-posting preset face sheet. */
export default function AvatarPicker(
  { id, name, avatar, basePath, compact = false }: AvatarPickerProps,
) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(avatar ?? "");

  const dialog = useRef<HTMLDialogElement>(null);

  // showModal puts the sheet in the top layer, so no tile or tab bar can sit
  // over it. Escape closes it natively.
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  return (
    <>
      <button
        type="button"
        class={compact
          ? "btn btn-secondary min-h-11 px-3 text-[13px]"
          : "btn btn-secondary"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        Change face
      </button>
      {open && (
        <dialog
          ref={dialog}
          class="anim-pop mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[24px] bg-surface p-5 pb-0 text-text shadow-card backdrop:bg-header/70 sm:mb-auto sm:rounded-[24px]"
          aria-labelledby={`avatar-title-${id}`}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div class="mb-4 flex items-start justify-between gap-3">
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
          <form method="post" action={basePath}>
            <input type="hidden" name="action" value="set-avatar" />
            <input type="hidden" name="personId" value={id} />
            <input type="hidden" name="avatar" value={selected} />
            <div class="grid grid-cols-4 gap-2">
              {AVATAR_IDS.map((face) => (
                <button
                  key={face}
                  type="button"
                  class={`tile aspect-square min-h-0 p-1 ${
                    selected === face ? "ring-2 ring-green" : ""
                  }`}
                  aria-pressed={selected === face ? "true" : "false"}
                  aria-label={`Face ${face}`}
                  onClick={() => setSelected(face)}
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
            <div class="sticky bottom-0 mt-3 bg-surface pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">
              <button
                type="button"
                class={`btn btn-secondary w-full ${
                  selected === "" ? "border-green" : ""
                }`}
                aria-pressed={selected === "" ? "true" : "false"}
                onClick={() => setSelected("")}
              >
                Use initials
              </button>
              <button type="submit" class="btn btn-primary mt-3 w-full">
                Use this face
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
