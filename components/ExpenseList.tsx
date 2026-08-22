import type { Expense, Person } from "../lib/types.ts";
import { formatAed, splitEqually } from "../lib/money.ts";

export default function ExpenseList(
  { expenses, people, canDelete }: {
    expenses: Expense[];
    people: Person[];
    canDelete: boolean;
  },
) {
  const nameOf = (id: string) =>
    people.find((p) => p.id === id)?.name ?? "someone";

  if (expenses.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[15px] text-muted">Nothing yet.</p>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3">
      {expenses.map((e) => {
        const participantIds = e.sharedBy.filter((id) =>
          people.some((p) => p.id === id)
        );
        // Payer first so the remainder lands on them, mirroring
        // lib/settle.ts exactly, so this breakdown can never disagree with
        // the balances the settle math produces.
        const ordered = [
          ...participantIds.filter((id) => id === e.paidBy),
          ...participantIds.filter((id) => id !== e.paidBy),
        ];
        const shares = splitEqually(e.amountFils, ordered.length);

        return (
          <details key={e.id} class="details-card card">
            <summary class="details-summary">
              <div class="flex items-baseline justify-between gap-3">
                <p class="text-[17px] font-bold leading-snug">
                  {e.description}
                </p>
                <p class="mono shrink-0 text-[17px] font-extrabold">
                  {formatAed(e.amountFils)}
                </p>
              </div>
              <p class="mt-1 text-[13px] text-muted">
                {nameOf(e.paidBy)} paid · split {ordered.length}{" "}
                {ordered.length === 1 ? "way" : "ways"}
              </p>
            </summary>

            <div class="details-body">
              <div class="flex flex-col gap-2">
                {ordered.map((id, i) => (
                  <div
                    key={id}
                    class="flex items-center justify-between gap-3 text-[15px]"
                  >
                    <span class="font-bold">
                      {nameOf(id)}
                      {id === e.paidBy
                        ? <span class="ml-2 text-[12px] text-muted">paid</span>
                        : null}
                    </span>
                    <span class="mono font-bold">{formatAed(shares[i])}</span>
                  </div>
                ))}
              </div>

              {canDelete
                ? (
                  <form method="post" class="mt-3">
                    <input
                      type="hidden"
                      name="action"
                      value="remove-expense"
                    />
                    <input type="hidden" name="expenseId" value={e.id} />
                    <button type="submit" class="btn btn-ghost">
                      Delete
                    </button>
                  </form>
                )
                : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
