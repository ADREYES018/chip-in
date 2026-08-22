import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { computeBalances, settle } from "../lib/settle.ts";
import CopyIban from "../islands/CopyIban.tsx";

/**
 * `lookupKey` is whichever token the viewer already has — the group id on the
 * owner page, the share token on the public one — so the IBAN endpoint is no
 * easier to reach than the page itself.
 */
export default function Balances(
  { group, lookupKey, canSettle }: {
    group: Group;
    lookupKey: string;
    canSettle: boolean;
  },
) {
  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";
  const personOf = (id: string) => group.people.find((p) => p.id === id);

  const balances = computeBalances(
    group.people.map((p) => p.id),
    group.expenses,
    group.settlements,
  );
  const transfers = settle(balances);

  if (group.people.length === 0) return null;

  if (transfers.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[19px] font-extrabold">All square</p>
        <p class="mt-1 text-[15px] text-muted">
          {group.expenses.length === 0
            ? "No expenses yet."
            : "Nobody owes anybody."}
        </p>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3">
      {transfers.map((t) => {
        const payee = personOf(t.toPersonId);
        return (
          <div
            key={`${t.fromPersonId}-${t.toPersonId}`}
            class="card overflow-hidden"
          >
            <div class="flex items-baseline justify-between gap-3 p-4">
              <p class="text-[17px] font-bold leading-snug">
                <span class="font-extrabold">{nameOf(t.fromPersonId)}</span>
                {" "}
                <span class="text-muted">pays</span>{" "}
                <span class="font-extrabold">{nameOf(t.toPersonId)}</span>
              </p>
              <p class="mono shrink-0 text-[19px] font-extrabold text-positive">
                {formatAed(t.amountFils)}
              </p>
            </div>
            {(payee?.iban || canSettle)
              ? (
                <div class="flex items-center justify-between gap-2 border-t-2 border-border bg-canvas px-4 py-3">
                  {payee?.iban
                    ? (
                      <CopyIban
                        accountName={payee.accountName}
                        lookupKey={lookupKey}
                        personId={payee.id}
                      />
                    )
                    : (
                      <p class="min-w-0 truncate text-[13px] font-bold text-muted">
                        No bank details
                      </p>
                    )}
                  {canSettle
                    ? (
                      <form method="post" class="shrink-0">
                        <input type="hidden" name="action" value="settle" />
                        <input
                          type="hidden"
                          name="fromPersonId"
                          value={t.fromPersonId}
                        />
                        <input
                          type="hidden"
                          name="toPersonId"
                          value={t.toPersonId}
                        />
                        <input
                          type="hidden"
                          name="amountFils"
                          value={String(t.amountFils)}
                        />
                        <button
                          type="submit"
                          class="icon-btn !border-positive !text-positive"
                          aria-label={`Mark ${
                            nameOf(t.fromPersonId)
                          } as having paid ${nameOf(t.toPersonId)}`}
                          title="Mark as paid"
                        >
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="3"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </button>
                      </form>
                    )
                    : null}
                </div>
              )
              : null}
          </div>
        );
      })}
    </div>
  );
}
