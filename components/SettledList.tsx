import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";

/**
 * Payments already made. Shown under the outstanding balances so settling is
 * visibly reversible — a mis-tap on "Mark as paid" is undone here rather than
 * being a silent, permanent adjustment to what everyone owes.
 */
export default function SettledList(
  { group, canUndo }: { group: Group; canUndo: boolean },
) {
  if (group.settlements.length === 0) return null;

  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";

  return (
    <details class="mt-6">
      <summary class="cursor-pointer text-[13px] font-extrabold uppercase tracking-wider text-muted">
        Settled ({group.settlements.length})
      </summary>
      <div class="mt-3 flex flex-col gap-2">
        {group.settlements.slice().reverse().map((s) => (
          <div
            key={s.id}
            class="card flex items-center justify-between gap-3 px-4 py-3"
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
    </details>
  );
}
