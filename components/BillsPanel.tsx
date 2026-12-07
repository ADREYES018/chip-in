import type { Actor } from "../lib/claim.ts";
import type { Group, Surface } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { computeBalances, settle } from "../lib/settle.ts";
import { getRequestViewer } from "../lib/viewer.ts";
import Balances from "./Balances.tsx";
import ExpenseList from "./ExpenseList.tsx";
import SettledList from "./SettledList.tsx";
import ProgressRing from "./ProgressRing.tsx";

/** The group's one main screen: what is left, who pays whom, then the bills. */
export default function BillsPanel(
  { group, basePath, lookupKey, origin, owner, justBill, justPaid }: {
    group: Group;
    basePath: string;
    lookupKey: string;
    origin: string;
    owner: boolean;
    /** Expense id from ?just=bill:<id> */
    justBill?: string;
    /** "<from>-<to>" from ?just=paid: */
    justPaid?: string;
  },
) {
  if (group.people.length === 0) {
    return (
      <div class="overlap card p-6 text-center">
        <p class="text-[19px] font-extrabold">Add your people first</p>
        {owner
          ? (
            <a href={`${basePath}?tab=people`} class="btn btn-primary mt-4">
              Add people
            </a>
          )
          : (
            <p class="mt-1 text-[15px] text-muted">
              Nobody has been added yet.
            </p>
          )}
      </div>
    );
  }

  const viewer = getRequestViewer();
  const surface: Surface = owner ? "owner" : "share";
  const actor: Actor = viewer?.actor ?? { deviceHash: null };
  const actorPersonId: string | null = viewer?.personId ?? null;

  const balances = computeBalances(
    group.people.map((p) => p.id),
    group.expenses,
    group.settlements,
  );
  const transfers = settle(balances);
  const myBalance = actorPersonId
    ? balances.find((b) => b.personId === actorPersonId)?.netFils ?? 0
    : null;
  const sum = (list: { amountFils: number }[]) =>
    list.reduce((s, x) => s + x.amountFils, 0);
  const open = sum(transfers);
  const paid = sum(group.settlements);
  const bills = group.expenses.length;

  return (
    <section>
      <div class="overlap balance-card">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[13px] font-extrabold">Left to settle</p>
            <p class="mono mt-1 break-words text-[36px] font-extrabold leading-none tracking-tight">
              <span class="mr-1.5 text-[17px] tracking-normal">AED</span>
              {formatAed(open)}
            </p>
            <p class="mt-2 text-[13px] font-bold">
              {open === 0
                ? bills === 0 ? "No bills yet" : "All square"
                : transfers.length === 1
                ? "1 payment to go"
                : `${transfers.length} payments to go`}
            </p>
            {myBalance !== null
              ? (
                <p class="mt-2 inline-block rounded-full bg-on-green-strong/10 px-2.5 py-0.5 text-[12px] font-extrabold text-on-green-strong">
                  {myBalance > 0
                    ? `You're owed AED ${formatAed(myBalance)}`
                    : myBalance < 0
                    ? `You owe AED ${formatAed(-myBalance)}`
                    : "You're all square"}
                </p>
              )
              : null}
          </div>
          {bills > 0
            ? (
              <span class="flex shrink-0 rounded-full bg-surface p-1.5">
                <ProgressRing
                  percent={open === 0 ? 100 : paid * 100 / (paid + open)}
                  size={68}
                  label="paid back"
                  animate={!!justPaid}
                />
              </span>
            )
            : null}
        </div>
        <div class="mt-4 flex min-h-[44px] items-center justify-between gap-3 border-t border-on-green-strong/20 pt-3">
          <p class="mono min-w-0 text-[13px] font-extrabold leading-snug">
            AED {formatAed(sum(group.expenses))} spent
            <span class="block font-bold">
              {bills} {bills === 1 ? "bill" : "bills"}
            </span>
          </p>
          {owner
            ? (
              <a
                href={`${basePath}/share`}
                class="btn shrink-0 bg-surface text-accent focus-visible:outline-on-green-strong"
              >
                Share group
              </a>
            )
            : null}
        </div>
      </div>

      <h2 class="mt-7 mb-3 text-[19px]">Who owes who</h2>
      <Balances
        group={group}
        basePath={basePath}
        lookupKey={lookupKey}
        origin={origin}
        surface={surface}
        actor={actor}
        actorPersonId={actorPersonId}
        justPaid={justPaid}
      />
      <SettledList
        group={group}
        basePath={basePath}
        surface={surface}
        actor={actor}
        actorPersonId={actorPersonId}
      />

      <h2 class="mt-8 mb-3 text-[19px]">Bills</h2>
      <ExpenseList
        expenses={group.expenses}
        people={group.people}
        editBase={`${basePath}/edit`}
        surface={surface}
        actor={actor}
        actorPersonId={actorPersonId}
        justBill={justBill}
      />
    </section>
  );
}
