import type { Group } from "../lib/types.ts";
import Avatar from "./Avatar.tsx";
import AvatarPicker from "../islands/AvatarPicker.tsx";
import { safeEqual } from "../lib/claim.ts";
import { getRequestViewer } from "../lib/viewer.ts";

export interface PeoplePanelProps {
  group: Group;
  /** "/g/<id>" or "/s/<token>". Forms post here. */
  basePath: string;
  /** Owner: add, rename, IBAN, remove. Share: pick a face only. */
  canManage: boolean;
  /** Person id from ?edit= */
  editId?: string;
}

export default function PeoplePanel(
  { group, basePath, canManage, editId }: PeoplePanelProps,
) {
  const viewer = getRequestViewer();
  const actor = viewer?.actor ?? { deviceHash: null };
  const people = group.people.map(({ id, name, avatar, claimHash }) => ({
    id,
    name,
    avatar,
    claimHash,
  }));
  const editing = canManage ? group.people.find((p) => p.id === editId) : null;

  return (
    <section>
      <h2 class="mb-3 text-[19px]">People</h2>
      {canManage && (
        <form method="post" class="card mb-4 flex flex-col gap-3 p-4">
          <input type="hidden" name="action" value="add-people" />
          <div>
            <label class="label" for="names">Add people</label>
            <textarea
              id="names"
              name="names"
              class="input"
              rows={2}
              placeholder="Ana, Ben, Carlo"
              required
              autoComplete="off"
            />
            <p class="mt-1 text-[13px] text-muted">
              Separate names with spaces, commas, or new lines.
            </p>
          </div>
          <button type="submit" class="btn btn-primary">Add people</button>
        </form>
      )}

      {editing
        ? (
          <div class="card p-4">
            <div class="mb-4 flex items-center gap-3">
              <div class="relative shrink-0 rounded-full">
                <Avatar
                  id={editing.id}
                  name={editing.name}
                  avatar={editing.avatar}
                  size={96}
                />
                <AvatarPicker
                  id={editing.id}
                  name={editing.name}
                  avatar={editing.avatar}
                  basePath={basePath}
                  overlay
                />
              </div>
              <div>
                <p class="text-[17px] font-extrabold">{editing.name}</p>
                <p class="text-[12px] font-bold text-muted">
                  Tap face to change
                </p>
              </div>
            </div>
            {editing.claimHash
              ? (
                <div class="mb-4 rounded-xl bg-surface p-3 text-[13px] text-muted">
                  <p>
                    {safeEqual(editing.claimHash, actor.deviceHash ?? undefined)
                      ? "Claimed on this device (You)."
                      : `Claimed on another device. Only that device (or you, as owner) can mark payments to ${editing.name} as paid.`}
                  </p>
                  <form method="post" class="mt-2">
                    <input type="hidden" name="action" value="release-claim" />
                    <input type="hidden" name="personId" value={editing.id} />
                    <button type="submit" class="btn btn-secondary w-full">
                      Reset claim
                    </button>
                  </form>
                </div>
              )
              : null}
            <form method="post" class="flex flex-col gap-3">
              <input type="hidden" name="action" value="edit-person" />
              <input type="hidden" name="personId" value={editing.id} />
              <div>
                <label class="label" for={`name-${editing.id}`}>Name</label>
                <input
                  id={`name-${editing.id}`}
                  name="personName"
                  class="input"
                  value={editing.name}
                  maxLength={40}
                  required
                  autoComplete="off"
                />
              </div>
              <div>
                <label class="label" for={`iban-${editing.id}`}>IBAN</label>
                <input
                  id={`iban-${editing.id}`}
                  name="iban"
                  class="input mono !text-[15px]"
                  value={editing.iban ?? ""}
                  placeholder="AE07 0331 2345 6789 0123 456"
                  autoComplete="off"
                />
              </div>
              <div>
                <label class="label" for={`acct-${editing.id}`}>
                  Account name
                </label>
                <input
                  id={`acct-${editing.id}`}
                  name="accountName"
                  class="input"
                  value={editing.accountName ?? ""}
                  placeholder="Juan dela Cruz"
                  maxLength={60}
                  autoComplete="off"
                />
              </div>
              <button type="submit" class="btn btn-primary">Save</button>
            </form>
            <form method="post" class="mt-2">
              <input type="hidden" name="action" value="remove-person" />
              <input type="hidden" name="personId" value={editing.id} />
              <button type="submit" class="btn btn-ghost">
                Remove from group
              </button>
            </form>
            <a
              href={`${basePath}?tab=people`}
              class="btn btn-secondary mt-2 w-full"
            >
              Done
            </a>
          </div>
        )
        : (
          <div class="grid grid-cols-2 gap-3">
            {people.map((p) => (
              <div key={p.id} class="tile min-h-[148px] justify-center">
                {canManage
                  ? (
                    <a
                      href={`${basePath}?tab=people&edit=${p.id}`}
                      class="absolute inset-0 z-0 rounded-[inherit]"
                      aria-label={`Edit ${p.name}`}
                    />
                  )
                  : null}
                {canManage
                  ? (
                    <div class="relative z-10 rounded-full">
                      <Avatar
                        id={p.id}
                        name={p.name}
                        avatar={p.avatar}
                        size={40}
                      />
                      <AvatarPicker
                        id={p.id}
                        name={p.name}
                        avatar={p.avatar}
                        basePath={basePath}
                        overlay
                      />
                    </div>
                  )
                  : (
                    <>
                      <Avatar
                        id={p.id}
                        name={p.name}
                        avatar={p.avatar}
                        size={96}
                      />
                      <AvatarPicker
                        id={p.id}
                        name={p.name}
                        avatar={p.avatar}
                        basePath={basePath}
                        overlay
                      />
                    </>
                  )}
                <span class="max-w-full truncate">{p.name}</span>
                {safeEqual(p.claimHash, actor.deviceHash ?? undefined)
                  ? (
                    <span class="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-extrabold text-positive">
                      You
                    </span>
                  )
                  : canManage && p.claimHash
                  ? (
                    <span class="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-muted">
                      Claimed
                    </span>
                  )
                  : null}
              </div>
            ))}
          </div>
        )}
    </section>
  );
}
