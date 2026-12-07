import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import Avatar from "./Avatar.tsx";
import { initials } from "./initials.ts";

/**
 * Payments already made. Shown under the outstanding balances so settling is
 * visibly reversible: a mis-tap on "Mark paid" is undone here rather than
 * being a silent, permanent adjustment to what everyone owes.
 */
export default function SettledList(
  { group, canUndo }: { group: Group; canUndo: boolean },
) {
  if (group.settlements.length === 0) return null;

  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";
  const short = initials(group.people);

  return (
    <div class="mt-5">
      <h3 class="label">Already paid ({group.settlements.length})</h3>
      <div class="card divide-y divide-border">
        {group.settlements.slice().reverse().map((s) => (
          <div
            key={s.id}
            class="flex min-h-[56px] items-center gap-3 py-1.5 pr-2 pl-3"
          >
            <Avatar
              id={s.fromPersonId}
              name={nameOf(s.fromPersonId)}
              avatar={group.people.find((p) => p.id === s.fromPersonId)?.avatar}
              label={short[s.fromPersonId]}
              size={32}
              decorative
            />
            <p class="min-w-0 flex-1 break-words text-[13px] font-bold leading-snug text-muted">
              {nameOf(s.fromPersonId)} paid {nameOf(s.toPersonId)}
              <span class="mono block text-[15px] font-extrabold text-text">
                {formatAed(s.amountFils)}
              </span>
            </p>
            {canUndo
              ? (
                <form method="post" class="shrink-0">
                  <input type="hidden" name="action" value="unsettle" />
                  <input type="hidden" name="settlementId" value={s.id} />
                  <button type="submit" class="btn btn-ghost">Undo</button>
                </form>
              )
              : null}
          </div>
        ))}
      </div>
    </div>
  );
}
