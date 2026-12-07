import type { Group } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { initials } from "./initials.ts";
import { lineLabel, receiptFor, receiptText } from "./receipt.ts";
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

  const selected = group.people.find((p) => p.id === personId);
  const short = initials(group.people);
  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";
  const href = (id: string) => `${basePath}?tab=receipts&person=${id}`;

  return (
    <section>
      <h2 class="mb-3 text-[19px]">Receipts</h2>
      <nav class="strip" aria-label="Whose receipt">
        <a
          href={`${basePath}?tab=receipts`}
          class="strip-item"
          aria-current={selected ? undefined : "page"}
        >
          <span class="avatar avatar-40">All</span>
          <span class="strip-name">Everyone</span>
        </a>
        {group.people.map((p) => (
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
            <span class="strip-name">{p.name}</span>
          </a>
        ))}
      </nav>

      {selected
        ? <PersonReceipt group={group} id={selected.id} origin={origin} />
        : (
          <div class="mt-3 flex flex-col gap-2">
            {group.people.map((p) => {
              const r = receiptFor(group, p.id);
              const status = r.owes.length > 0
                ? r.owes.map((t) =>
                  `Owes ${nameOf(t.toPersonId)} ${formatAed(t.amountFils)}`
                ).join(", ")
                : r.gets.length > 0
                ? `Gets back ${
                  formatAed(r.gets.reduce((s, t) => s + t.amountFils, 0))
                }`
                : "All square";
              return (
                <a key={p.id} href={href(p.id)} class="ticket block px-4 py-3">
                  <div class="flex items-center gap-3">
                    <Avatar
                      id={p.id}
                      name={p.name}
                      avatar={p.avatar}
                      size={40}
                    />
                    <div class="min-w-0 flex-1">
                      <Row label={p.name} fils={r.consumedFils} strong />
                      <p class="mt-1 text-[13px] text-muted">{status}</p>
                    </div>
                    {r.owes.length + r.gets.length === 0 && (
                      <span class="success-tick" aria-label="All paid up">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                    )}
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
  { group, id, origin }: { group: Group; id: string; origin: string },
) {
  const nameOf = (pid: string) =>
    group.people.find((p) => p.id === pid)?.name ?? "someone";
  const r = receiptFor(group, id);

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
          <h3 class="text-[19px]">{nameOf(id)}</h3>
          {r.owes.length + r.gets.length === 0 && (
            <span class="success-tick ml-auto" aria-label="All paid up">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          )}
        </div>
        {r.bills.length === 0
          ? (
            <p class="px-4 pt-2 pb-4 text-[15px] text-muted">
              Not on any bill yet.
            </p>
          )
          : r.bills.map((b, i) => (
            <div key={i} class="receipt-block">
              <Row label={b.description} fils={b.totalFils} strong />
              <div class="mt-1 flex flex-col gap-1 text-muted">
                {b.lines.map((l, j) => (
                  <Row key={j} label={lineLabel(l)} fils={l.fils} />
                ))}
              </div>
            </div>
          ))}

        <div class="ticket-cut" aria-hidden="true" />
        <div class="receipt-block flex flex-col gap-1 pb-4">
          <Row label="Total had" fils={r.consumedFils} strong />
          <Row label="Paid for bills" fils={r.paidFils} />
          {r.sentFils ? <Row label="Paid back" fils={r.sentFils} /> : null}
          {r.receivedFils
            ? <Row label="Got back" fils={r.receivedFils} />
            : null}
        </div>

        <div class="receipt-block flex flex-col gap-1">
          {r.owes.map((t) => (
            <div key={t.toPersonId} class="text-negative">
              <Row
                label={`Still owes ${nameOf(t.toPersonId)}`}
                fils={t.amountFils}
                strong
              />
            </div>
          ))}
          {r.gets.map((t) => (
            <Row
              key={t.fromPersonId}
              label={`Gets from ${nameOf(t.fromPersonId)}`}
              fils={t.amountFils}
              strong
            />
          ))}
          {r.owes.length + r.gets.length === 0
            ? <p class="text-[17px] font-extrabold">All square</p>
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
