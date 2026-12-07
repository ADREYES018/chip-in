import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { computeBalances, settle } from "../lib/settle.ts";
import CopyIban from "../islands/CopyIban.tsx";
import CopyText from "../islands/CopyText.tsx";
import Avatar from "./Avatar.tsx";
import { initials } from "./initials.ts";

function SuccessTick({ small }: { small?: boolean }) {
  return (
    <span
      class={`success-tick anim-tick anim-pop shrink-0 ${
        small ? "h-8 w-8 [&_svg]:h-5 [&_svg]:w-5" : ""
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24">
        <path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/**
 * `lookupKey` is whichever token the viewer already has (the group id on the
 * owner page, the share token on the public one), so the IBAN endpoint is no
 * easier to reach than the page itself.
 */
export default function Balances(
  { group, lookupKey, origin, canSettle, justPaid }: {
    group: Group;
    lookupKey: string;
    origin: string;
    canSettle: boolean;
    justPaid?: string;
  },
) {
  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";
  const personOf = (id: string) => group.people.find((p) => p.id === id);
  const short = initials(group.people);
  const face = (id: string) => (
    <Avatar
      id={id}
      name={nameOf(id)}
      avatar={personOf(id)?.avatar}
      label={short[id]}
      decorative
    />
  );

  const balances = computeBalances(
    group.people.map((p) => p.id),
    group.expenses,
    group.settlements,
  );
  const transfers = settle(balances);

  if (group.people.length === 0) return null;

  // The marker is only honoured when such a payment is really stored.
  const latest = justPaid
    ? group.settlements.findLast((s) =>
      `${s.fromPersonId}-${s.toPersonId}` === justPaid
    )
    : undefined;

  if (transfers.length === 0) {
    return (
      <div
        class={`card flex flex-col items-center p-6 text-center ${
          latest ? "anim-slide-in" : ""
        }`}
        role={latest ? "status" : undefined}
      >
        {latest ? <SuccessTick /> : null}
        <p class={`text-[19px] font-extrabold ${latest ? "mt-3" : ""}`}>
          All square
        </p>
        <p class="mt-1 text-[15px] text-muted">
          {group.expenses.length === 0
            ? "No bills yet."
            : "Nobody owes anybody."}
        </p>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3">
      {latest
        ? (
          <div
            role="status"
            class="anim-slide-in flex items-center gap-3 rounded-card bg-green-soft p-4"
          >
            <SuccessTick small />
            <p class="min-w-0 break-words text-[15px] font-extrabold">
              {nameOf(latest.fromPersonId)} paid {nameOf(latest.toPersonId)}
              {" "}
              <span class="mono whitespace-nowrap">
                AED {formatAed(latest.amountFils)}
              </span>
            </p>
          </div>
        )
        : null}

      {transfers.map((t) => {
        const payee = personOf(t.toPersonId);
        const key = `${t.fromPersonId}-${t.toPersonId}`;
        const from = nameOf(t.fromPersonId);
        const to = nameOf(t.toPersonId);
        return (
          <article key={key} class="card p-4" aria-label={`${from} pays ${to}`}>
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2" aria-hidden="true">
                {face(t.fromPersonId)}
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="text-muted"
                >
                  <path d="M3 10h13M11 5l5 5-5 5" />
                </svg>
                {face(t.toPersonId)}
              </div>
              <p class="mono min-w-0 text-right text-[22px] font-extrabold text-positive">
                <span class="mr-1 text-[13px]">AED</span>
                {formatAed(t.amountFils)}
              </p>
            </div>
            <p class="mt-2 break-words text-[17px] leading-snug">
              <span class="font-extrabold">{from}</span>{" "}
              <span class="text-muted">pays</span>{" "}
              <span class="font-extrabold">{to}</span>
            </p>

            <div class="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              {payee?.iban
                ? (
                  <CopyIban
                    accountName={payee.accountName}
                    lookupKey={lookupKey}
                    personId={payee.id}
                  />
                )
                : (
                  <p class="text-[13px] font-bold text-muted">
                    No bank details
                  </p>
                )}

              {canSettle
                ? (
                  <form method="post" class="flex items-stretch gap-2">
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
                    <label class="input flex min-w-0 flex-1 items-center gap-2 py-0 focus-within:border-accent">
                      <span class="text-[13px] font-extrabold text-muted">
                        AED
                      </span>
                      <input
                        name="amountAed"
                        class="mono min-h-[44px] w-full min-w-0 bg-transparent font-extrabold outline-none"
                        inputMode="decimal"
                        value={formatAed(t.amountFils)}
                        autoComplete="off"
                        required
                        aria-label={`Amount ${from} paid ${to}, in AED`}
                      />
                    </label>
                    <button
                      type="submit"
                      class="btn shrink-0 bg-green-soft text-positive"
                      aria-label={`Mark paid: ${from} to ${to}`}
                    >
                      Mark paid
                    </button>
                  </form>
                )
                : null}

              {/* A reminder is the quieter action: outline, not the green fill. */}
              <div class="[&_button]:min-h-[44px] [&_button]:w-full [&_button]:border-border [&_button]:bg-transparent [&_button]:text-accent [&_button:hover]:bg-canvas">
                <CopyText
                  label="Copy reminder"
                  // Serialized into the page: names, amount and the share link
                  // only. Never bank details or the owner link.
                  text={`Hi ${from}, a reminder that you owe ${to} AED ${
                    formatAed(t.amountFils)
                  }. ${origin}/s/${group.shareToken}`}
                />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
