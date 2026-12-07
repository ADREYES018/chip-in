import type { Expense, Person } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { breakdown } from "../lib/split.ts";

export default function ExpenseList(
  { expenses, people, editBase }: {
    expenses: Expense[];
    people: Person[];
    /** Null on the share link: no editing there. */
    editBase: string | null;
  },
) {
  const nameOf = (id: string) =>
    people.find((p) => p.id === id)?.name ?? "someone";

  if (expenses.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[15px] text-muted">No bills yet.</p>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3">
      {expenses.slice().reverse().map((e) => {
        const shares = breakdown(e, people.map((p) => p.id));

        return (
          <details key={e.id} class="details-card card">
            <summary class="details-summary">
              <div class="flex items-baseline justify-between gap-3">
                <p class="min-w-0 break-words text-[17px] font-bold leading-snug">
                  {e.description}
                </p>
                <p class="mono shrink-0 text-[17px] font-extrabold">
                  {formatAed(e.amountFils)}
                </p>
              </div>
              <p class="mt-1 text-[13px] text-muted">
                {nameOf(e.paidBy)} paid · split {shares.length}{" "}
                {shares.length === 1 ? "way" : "ways"}
              </p>
            </summary>

            <div class="details-body">
              <div class="flex flex-col gap-2">
                {shares.map((s) => (
                  <div
                    key={s.personId}
                    class="flex items-center justify-between gap-3 text-[15px]"
                  >
                    <span class="font-bold">
                      {nameOf(s.personId)}
                      {s.personId === e.paidBy
                        ? <span class="ml-2 text-[12px] text-muted">paid</span>
                        : null}
                    </span>
                    <span class="mono font-bold">{formatAed(s.totalFils)}</span>
                  </div>
                ))}
              </div>

              {editBase
                ? (
                  <a
                    href={`${editBase}/${e.id}`}
                    class="btn btn-secondary mt-3 w-full"
                  >
                    Edit bill
                  </a>
                )
                : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
