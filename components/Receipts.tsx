import type { Group } from "../lib/types.ts";
import { getRequestViewer } from "../lib/viewer.ts";
import { formatAed } from "../lib/money.ts";
import { initials } from "./initials.ts";
import {
  lineLabel,
  receiptFor,
  receiptStatus,
  receiptText,
} from "./receipt.ts";
import CopyIban from "../islands/CopyIban.tsx";
import CopyText from "../islands/CopyText.tsx";
import Avatar from "./Avatar.tsx";

function Row(
  { label, fils, strong }: { label: string; fils: number; strong?: boolean },
) {
  return (
    <div
      class={`flex items-baseline justify-between gap-3 ${
        strong ? "text-[17px] font-extrabold" : "text-[15px]"
      }`}
    >
      <span class="min-w-0 break-words">{label}</span>
      <span class="mono shrink-0">{formatAed(fils)}</span>
    </div>
  );
}

function MathRow(
  { label, value, tone }: {
    label: string;
    value: string;
    tone?: "positive" | "muted";
  },
) {
  return (
    <div class="flex items-baseline justify-between gap-3 text-[15px]">
      <span class="min-w-0 break-words text-muted">{label}</span>
      <span
        class={`mono shrink-0 font-bold ${
          tone === "positive" ? "text-positive" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function ReceiptStamp(
  { status }: { status: "paid" | "unpaid" | "owed" | "none" },
) {
  if (status === "paid") {
    return (
      <span class="h-11 w-11 rounded-full border-2 border-green bg-green-soft text-positive -rotate-6 motion-reduce:rotate-0 inline-flex items-center justify-center text-[11px] font-extrabold uppercase tracking-wider shrink-0">
        PAID
      </span>
    );
  }
  if (status === "unpaid") {
    return (
      <span class="inline-flex items-center gap-1 rounded-full border-2 border-coral/50 bg-coral-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-negative shrink-0">
        NOT PAID
      </span>
    );
  }
  if (status === "owed") {
    return (
      <span class="inline-flex items-center rounded-full border border-green/40 bg-green-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-positive shrink-0">
        OWED
      </span>
    );
  }
  return (
    <span class="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-muted shrink-0">
      No bills
    </span>
  );
}

export default function Receipts(
  { group, basePath, origin, personId }: {
    group: Group;
    basePath: string;
    origin: string;
    personId: string | null;
  },
) {
  if (group.people.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[15px] text-muted">Nobody has been added yet.</p>
      </div>
    );
  }

  const viewer = getRequestViewer();
  const actorPersonId = viewer?.personId ?? null;
  const lookupKey = viewer?.lookupKey ?? group.shareToken;

  const showAll = personId === "all";
  const explicit = !showAll && personId
    ? group.people.find((p) => p.id === personId)
    : undefined;
  const defaultMe = !showAll && !personId && actorPersonId
    ? group.people.find((p) => p.id === actorPersonId)
    : undefined;
  const selected = explicit ?? defaultMe;

  const allHref = actorPersonId
    ? `${basePath}?tab=receipts&person=all`
    : `${basePath}?tab=receipts`;
  const href = (id: string) => `${basePath}?tab=receipts&person=${id}`;

  const orderedPeople = actorPersonId
    ? [
      ...group.people.filter((p) => p.id === actorPersonId),
      ...group.people.filter((p) => p.id !== actorPersonId),
    ]
    : group.people;

  const short = initials(group.people);
  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";

  return (
    <section>
      <div class="mb-2 flex items-baseline justify-between gap-3">
        <h2 class="text-[19px]">Receipts</h2>
        {selected && (
          <a
            href={allHref}
            class="text-[13px] font-bold text-accent hover:underline"
          >
            ← All receipts
          </a>
        )}
      </div>
      {!selected && (
        <p class="mb-3 text-[14px] text-muted">
          Tap a name to see what they had and how the total adds up.
        </p>
      )}

      <div class="strip-sticky sticky top-0 z-10 -mx-5 bg-canvas/95 px-5 py-2 backdrop-blur-md">
        <nav class="strip" aria-label="Whose receipt">
          <a
            href={allHref}
            class="strip-item"
            aria-current={selected ? undefined : "page"}
          >
            <span class="avatar avatar-40">All</span>
            <span class="strip-name">Everyone</span>
          </a>
          {orderedPeople.map((p) => {
            const isMe = p.id === actorPersonId;
            return (
              <a
                key={p.id}
                href={href(p.id)}
                class="strip-item"
                aria-current={selected?.id === p.id ? "page" : undefined}
              >
                <Avatar
                  id={p.id}
                  name={p.name}
                  avatar={p.avatar}
                  size={40}
                  label={short[p.id]}
                  decorative
                />
                <span class="strip-name">{isMe ? "You" : p.name}</span>
              </a>
            );
          })}
        </nav>
      </div>

      {selected
        ? (
          <PersonReceipt
            group={group}
            id={selected.id}
            origin={origin}
            actorPersonId={actorPersonId}
            lookupKey={lookupKey}
          />
        )
        : (
          <div class="mt-3 flex flex-col gap-2">
            {orderedPeople.map((p) => {
              const isMe = p.id === actorPersonId;
              const r = receiptFor(group, p.id);
              const status = receiptStatus(r);
              const totalGets = r.gets.reduce((s, t) => s + t.amountFils, 0);

              return (
                <a
                  key={p.id}
                  href={href(p.id)}
                  class="ticket block px-4 py-3.5"
                >
                  <div class="flex items-center gap-3">
                    <Avatar
                      id={p.id}
                      name={p.name}
                      avatar={p.avatar}
                      size={40}
                    />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2">
                        <span class="truncate text-[17px] font-extrabold">
                          {p.name}
                        </span>
                        {isMe && (
                          <span class="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-positive">
                            You
                          </span>
                        )}
                      </div>
                      {r.owes.length > 0
                        ? (
                          <p class="mt-0.5 text-[14px] font-extrabold text-negative">
                            {r.owes.map((t) =>
                              `Owes ${nameOf(t.toPersonId)} AED ${
                                formatAed(t.amountFils)
                              }`
                            ).join(", ")}
                          </p>
                        )
                        : r.gets.length > 0
                        ? (
                          <p class="mt-0.5 text-[14px] font-extrabold text-positive">
                            Gets back AED {formatAed(totalGets)}
                          </p>
                        )
                        : status === "paid"
                        ? (
                          <p class="mt-0.5 text-[14px] font-extrabold text-positive">
                            All square
                          </p>
                        )
                        : (
                          <p class="mt-0.5 text-[14px] text-muted">
                            Not on any bill yet
                          </p>
                        )}
                      {r.bills.length > 0 && (
                        <p class="mt-0.5 text-[12px] text-muted">
                          Share of bills: AED {formatAed(r.consumedFils)} ·{" "}
                          {r.bills.length}{" "}
                          {r.bills.length === 1 ? "bill" : "bills"}
                        </p>
                      )}
                    </div>
                    <ReceiptStamp status={status} />
                    <span
                      class="text-[18px] font-bold text-muted"
                      aria-hidden="true"
                    >
                      ›
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )}
    </section>
  );
}

function PersonReceipt(
  { group, id, origin, actorPersonId, lookupKey }: {
    group: Group;
    id: string;
    origin: string;
    actorPersonId: string | null;
    lookupKey: string;
  },
) {
  const nameOf = (pid: string) =>
    group.people.find((p) => p.id === pid)?.name ?? "someone";
  const r = receiptFor(group, id);
  const isMe = actorPersonId === id;
  const status = receiptStatus(r);
  const totalGets = r.gets.reduce((s, t) => s + t.amountFils, 0);

  return (
    <div class="mt-3 flex flex-col gap-3">
      <div class="ticket px-4 pt-4">
        <div class="flex items-center gap-3">
          <Avatar
            id={id}
            name={nameOf(id)}
            avatar={group.people.find((p) => p.id === id)?.avatar}
            size={40}
          />
          <h3 class="min-w-0 flex-1 truncate text-[19px]">
            {isMe ? `Your receipt (${nameOf(id)})` : `${nameOf(id)}'s receipt`}
          </h3>
          <ReceiptStamp status={status} />
        </div>

        {r.owes.length > 0
          ? (
            <div class="mt-3 flex flex-col gap-3 rounded-chip bg-coral-soft p-3.5">
              {r.owes.map((t) => {
                const payee = group.people.find((p) => p.id === t.toPersonId);
                return (
                  <div key={t.toPersonId} class="flex flex-col gap-2">
                    <div class="flex items-baseline justify-between gap-3">
                      <span class="text-[15px] font-extrabold text-negative">
                        {isMe
                          ? `You owe ${nameOf(t.toPersonId)}`
                          : `${nameOf(id)} owes ${nameOf(t.toPersonId)}`}
                      </span>
                      <span class="mono shrink-0 text-[20px] font-extrabold text-negative">
                        AED {formatAed(t.amountFils)}
                      </span>
                    </div>
                    {payee?.iban && (
                      <CopyIban
                        accountName={payee.accountName ?? null}
                        lookupKey={lookupKey}
                        personId={payee.id}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )
          : r.gets.length > 0
          ? (
            <div class="mt-3 rounded-chip bg-green-soft p-3.5">
              <div class="flex items-baseline justify-between gap-3">
                <span class="text-[15px] font-extrabold text-positive">
                  {isMe ? "You're owed" : `${nameOf(id)} gets back`}
                </span>
                <span class="mono shrink-0 text-[20px] font-extrabold text-positive">
                  AED {formatAed(totalGets)}
                </span>
              </div>
              <p class="mt-1 text-[13px] font-bold text-positive">
                from {r.gets.map((t) => nameOf(t.fromPersonId)).join(", ")}
              </p>
            </div>
          )
          : status === "paid"
          ? (
            <div class="mt-3 rounded-chip bg-green-soft p-3.5">
              <p class="text-[15px] font-extrabold text-positive">
                All square. Nothing left to pay.
              </p>
            </div>
          )
          : (
            <div class="mt-3 rounded-chip bg-canvas p-3.5">
              <p class="text-[14px] text-muted">Not on any bill yet.</p>
            </div>
          )}

        {r.bills.length > 0 && (
          <p class="mt-4 text-[11px] font-extrabold uppercase tracking-wider text-muted">
            {isMe ? "What you had" : "Itemised bills"}
          </p>
        )}

        {r.bills.map((b) => (
          <div key={b.expenseId} class="receipt-block">
            <Row label={b.description} fils={b.totalFils} strong />
            <p class="mt-0.5 text-[12px] font-bold text-muted">
              Paid by{" "}
              {b.paidBy === id ? (isMe ? "you" : nameOf(id)) : nameOf(b.paidBy)}
            </p>
            <div class="mt-1.5 flex flex-col gap-1 text-muted">
              {b.lines.map((l, j) => (
                <Row key={j} label={lineLabel(l)} fils={l.fils} />
              ))}
            </div>
          </div>
        ))}

        <div class="ticket-cut" aria-hidden="true" />
        <div class="receipt-block flex flex-col gap-1.5 pb-4">
          <p class="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-muted">
            How this adds up
          </p>
          <MathRow
            label="Share of bills"
            value={`AED ${formatAed(r.consumedFils)}`}
          />
          {r.paidFils > 0 && (
            <MathRow
              label="Paid upfront for bills"
              value={`- AED ${formatAed(r.paidFils)}`}
              tone="positive"
            />
          )}
          {r.sentFils > 0 && (
            <MathRow
              label="Already paid back"
              value={`- AED ${formatAed(r.sentFils)}`}
              tone="positive"
            />
          )}
          {r.receivedFils > 0 && (
            <MathRow
              label="Already got back"
              value={`+ AED ${formatAed(r.receivedFils)}`}
            />
          )}
        </div>

        <div class="receipt-block flex flex-col gap-1">
          {r.owes.map((t) => (
            <div key={t.toPersonId} class="text-negative">
              <Row
                label={isMe
                  ? `You still owe ${nameOf(t.toPersonId)}`
                  : `Still owes ${nameOf(t.toPersonId)}`}
                fils={t.amountFils}
                strong
              />
            </div>
          ))}
          {r.gets.map((t) => (
            <div key={t.fromPersonId} class="text-positive">
              <Row
                label={`Gets from ${nameOf(t.fromPersonId)}`}
                fils={t.amountFils}
                strong
              />
            </div>
          ))}
          {r.owes.length + r.gets.length === 0
            ? (
              <p class="text-[17px] font-extrabold text-positive">
                All square
              </p>
            )
            : null}
        </div>
      </div>

      <CopyText
        text={receiptText(group, id, origin)}
        label="Copy for chat"
      />
    </div>
  );
}
