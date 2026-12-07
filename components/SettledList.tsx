import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";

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

  return (
    <div class="mt-5">
      <h3 class="label">Already paid ({group.settlements.length})</h3>
      <div class="flex flex-col gap-2">
        {group.settlements.slice().reverse().map((s) => (
          <div
            key={s.id}
            class="card flex min-h-[52px] items-center justify-between gap-3 py-1 pr-2 pl-4"
          >
            <p class="min-w-0 truncate text-[15px] font-bold text-muted">
              {nameOf(s.fromPersonId)} paid {nameOf(s.toPersonId)}
            </p>
            <div class="flex shrink-0 items-center gap-2">
              <span class="mono text-[15px] font-extrabold text-muted">
                {formatAed(s.amountFils)}
              </span>
              {canUndo
                ? (
                  <form method="post">
                    <input type="hidden" name="action" value="unsettle" />
                    <input type="hidden" name="settlementId" value={s.id} />
                    <button type="submit" class="btn btn-ghost">Undo</button>
                  </form>
                )
                : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
