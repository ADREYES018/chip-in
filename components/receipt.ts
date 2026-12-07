import type { Group } from "../lib/types.ts";
import { breakdown, type BreakdownLine } from "../lib/split.ts";
import { computeBalances, settle } from "../lib/settle.ts";
import { formatAed } from "../lib/money.ts";

/** Everything on one person's receipt. */
export function receiptFor(group: Group, personId: string) {
  const ids = group.people.map((p) => p.id);
  const sum = (list: { amountFils: number }[]) =>
    list.reduce((s, x) => s + x.amountFils, 0);

  const split = group.expenses.map((expense) => ({
    expense,
    shares: breakdown(expense, ids),
  }));
  const bills = split.flatMap(({ expense, shares }) => {
    const mine = shares.find((s) => s.personId === personId);
    return mine
      ? [{
        expenseId: expense.id,
        description: expense.description,
        paidBy: expense.paidBy,
        lines: mine.lines,
        totalFils: mine.totalFils,
      }]
      : [];
  });
  const transfers = settle(
    computeBalances(ids, group.expenses, group.settlements),
  );

  return {
    bills,
    consumedFils: bills.reduce((s, b) => s + b.totalFils, 0),
    // Same rule as computeBalances: a bill nobody is left on counts for nothing.
    paidFils: sum(
      split.filter((x) => x.expense.paidBy === personId && x.shares.length > 0)
        .map((x) => x.expense),
    ),
    sentFils: sum(
      group.settlements.filter((s) => s.fromPersonId === personId),
    ),
    receivedFils: sum(
      group.settlements.filter((s) => s.toPersonId === personId),
    ),
    owes: transfers.filter((t) => t.fromPersonId === personId),
    gets: transfers.filter((t) => t.toPersonId === personId),
  };
}

export function receiptStatus(
  r: ReturnType<typeof receiptFor>,
): "paid" | "unpaid" | "owed" | "none" {
  if (r.owes.length > 0) return "unpaid";
  if (r.gets.length > 0) return "owed";
  if (
    r.bills.length > 0 || r.paidFils > 0 || r.sentFils > 0 ||
    r.receivedFils > 0
  ) {
    return "paid";
  }
  return "none";
}

export const lineLabel = (line: BreakdownLine) =>
  (line.splitAmong ?? 1) > 1 ? `${line.label} /${line.splitAmong}` : line.label;

/**
 * The receipt as plain text for a group chat. It builds the link itself, from
 * the share token, so the private owner link can never be passed in. No bank
 * details: only names, bill and item names, and amounts.
 */
export function receiptText(
  group: Group,
  personId: string,
  origin: string,
): string {
  const nameOf = (id: string) =>
    group.people.find((p) => p.id === id)?.name ?? "someone";
  const r = receiptFor(group, personId);
  const money = (fils: number) => `AED ${formatAed(fils)}`;

  return [
    `${nameOf(personId)}, ${group.name}`,
    ...r.bills.flatMap((b) => [
      "",
      `${b.description}: ${formatAed(b.totalFils)}`,
      ...b.lines.map((l) => `- ${lineLabel(l)}: ${formatAed(l.fils)}`),
    ]),
    "",
    `Total had: ${money(r.consumedFils)}`,
    `Paid for bills: ${money(r.paidFils)}`,
    ...(r.sentFils ? [`Paid back: ${money(r.sentFils)}`] : []),
    ...(r.receivedFils ? [`Got back: ${money(r.receivedFils)}`] : []),
    ...r.owes.map((t) =>
      `Still owes ${nameOf(t.toPersonId)}: ${money(t.amountFils)}`
    ),
    ...r.gets.map((t) =>
      `Gets from ${nameOf(t.fromPersonId)}: ${money(t.amountFils)}`
    ),
    ...(r.owes.length + r.gets.length === 0 ? ["All square"] : []),
    "",
    `${origin}/s/${group.shareToken}?tab=receipts&person=${personId}`,
  ].join("\n");
}
