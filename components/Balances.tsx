import { type Actor, canSettleTransfer, canUnsettle } from "../lib/claim.ts";
import type { Group, Surface } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { computeBalances, settle } from "../lib/settle.ts";
import CopyIban from "../islands/CopyIban.tsx";
import CopyText from "../islands/CopyText.tsx";
import PaidUndoToast from "../islands/PaidUndoToast.tsx";
import Avatar from "./Avatar.tsx";
import StatusStamp from "./StatusStamp.tsx";
import { initials } from "./initials.ts";

/**
 * `lookupKey` is whichever token the viewer already has (the group id on the
 * owner page, the share token on the public one), so the IBAN endpoint is no
 * easier to reach than the page itself.
 */
export default function Balances(
  {
    group,
    basePath,
    lookupKey,
    origin,
    surface = "owner",
    actor = { deviceHash: null },
    actorPersonId = null,
    justPaid,
  }: {
    group: Group;
    basePath: string;
    lookupKey: string;
    origin: string;
    surface?: Surface;
    actor?: Actor;
    actorPersonId?: string | null;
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
      s.id === justPaid || `${s.fromPersonId}-${s.toPersonId}` === justPaid
    )
    : undefined;

  const undoToast = latest
    ? (
      <PaidUndoToast
        settlementId={latest.id}
        fromName={nameOf(latest.fromPersonId)}
        toName={nameOf(latest.toPersonId)}
        amountText={formatAed(latest.amountFils)}
        postTo={basePath}
        canUndo={canUnsettle(surface, group, latest, actor)}
      />
    )
    : null;

  if (transfers.length === 0) {
    return (
      <div class="flex flex-col gap-3">
        {undoToast}
        <div
          class={`card flex flex-col items-center p-6 text-center ${
            latest ? "anim-slide-in" : ""
          }`}
          role={latest ? "status" : undefined}
        >
          {group.expenses.length > 0
            ? <StatusStamp status="paid" size="md" animate={!!latest} />
            : null}
          <p
            class={`text-[19px] font-extrabold ${
              group.expenses.length > 0 ? "mt-3" : ""
            }`}
          >
            All square
          </p>
          <p class="mt-1 text-[15px] text-muted">
            {group.expenses.length === 0
              ? "No bills yet."
              : "Nobody owes anybody."}
          </p>
        </div>
      </div>
    );
  }

  const orderedTransfers = actorPersonId
    ? [
      ...transfers.filter((t) =>
        t.fromPersonId === actorPersonId || t.toPersonId === actorPersonId
      ),
      ...transfers.filter((t) =>
        t.fromPersonId !== actorPersonId && t.toPersonId !== actorPersonId
      ),
    ]
    : transfers;

  return (
    <div class="flex flex-col gap-3">
      {undoToast}

      {orderedTransfers.map((t) => {
        const payee = personOf(t.toPersonId);
        const key = `${t.fromPersonId}-${t.toPersonId}`;
        const from = nameOf(t.fromPersonId);
        const to = nameOf(t.toPersonId);
        const isFromMe = actorPersonId === t.fromPersonId;
        const isToMe = actorPersonId === t.toPersonId;
        const borderAccent = isFromMe
          ? "border-coral/40"
          : isToMe
          ? "border-green/40"
          : "";
        const canMarkPaid = canSettleTransfer(
          surface,
          group,
          t.toPersonId,
          actor,
        );

        return (
          <article
            key={key}
            class={`card p-4 ${borderAccent}`}
            aria-label={`${from} pays ${to}`}
          >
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
              <div class="flex min-w-0 items-center gap-2">
                <StatusStamp status="unpaid" size="sm" />
                <p class="mono min-w-0 text-right text-[22px] font-extrabold text-positive">
                  <span class="mr-1 text-[13px]">AED</span>
                  {formatAed(t.amountFils)}
                </p>
              </div>
            </div>
            <p class="mt-2 break-words text-[17px] leading-snug">
              {isFromMe
                ? (
                  <>
                    <span class="font-extrabold">You</span>{" "}
                    <span class="text-muted">pay</span>{" "}
                    <span class="font-extrabold">{to}</span>
                  </>
                )
                : isToMe
                ? (
                  <>
                    <span class="font-extrabold">{from}</span>{" "}
                    <span class="text-muted">pays</span>{" "}
                    <span class="font-extrabold">you</span>
                  </>
                )
                : (
                  <>
                    <span class="font-extrabold">{from}</span>{" "}
                    <span class="text-muted">pays</span>{" "}
                    <span class="font-extrabold">{to}</span>
                  </>
                )}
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

              {canMarkPaid
                ? (
                  <>
                    <form
                      method="post"
                      action={basePath}
                      class="flex items-stretch gap-2"
                    >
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
                    {surface === "owner" && actorPersonId &&
                        t.toPersonId !== actorPersonId
                      ? (
                        <p class="text-[12px] font-bold text-muted">
                          Only {to} (or you, as group owner) can mark this paid.
                        </p>
                      )
                      : null}
                  </>
                )
                : (
                  <p class="text-[13px] font-bold text-muted">
                    Only {to} can mark this paid
                  </p>
                )}

              {/* A reminder is the quieter action: small compact pill. */}
              <div class="flex justify-end pt-0.5">
                <CopyText
                  compact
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
