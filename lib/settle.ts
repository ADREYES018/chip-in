import type { Expense, Settlement } from "./types.ts";
import { splitEqually } from "./money.ts";

export interface Balance {
  personId: string;
  /** Positive: owed money. Negative: owes money. Integer fils. */
  netFils: number;
}

export interface Transfer {
  fromPersonId: string;
  toPersonId: string;
  amountFils: number;
}

/**
 * Net position per person: what they paid out, minus what they consumed.
 *
 * The payer is placed first in the split so they absorb any rounding
 * remainder (see splitEqually).
 */
export function computeBalances(
  personIds: string[],
  expenses: Expense[],
  settlements: Settlement[] = [],
): Balance[] {
  const net = new Map<string, number>(personIds.map((id) => [id, 0]));

  for (const expense of expenses) {
    const participants = expense.sharedBy.filter((id) => net.has(id));
    if (participants.length === 0) continue;

    if (net.has(expense.paidBy)) {
      net.set(expense.paidBy, net.get(expense.paidBy)! + expense.amountFils);
    }

    // Payer first so the remainder lands on them.
    const ordered = [
      ...participants.filter((id) => id === expense.paidBy),
      ...participants.filter((id) => id !== expense.paidBy),
    ];
    const shares = splitEqually(expense.amountFils, ordered.length);
    ordered.forEach((id, i) => net.set(id, net.get(id)! - shares[i]));
  }

  // A settlement is money that already changed hands: the payer's debt shrinks
  // and the payee is owed that much less. Same arithmetic as a transfer, which
  // is why settling everything lands every balance on zero.
  for (const s of settlements) {
    if (net.has(s.fromPersonId)) {
      net.set(s.fromPersonId, net.get(s.fromPersonId)! + s.amountFils);
    }
    if (net.has(s.toPersonId)) {
      net.set(s.toPersonId, net.get(s.toPersonId)! - s.amountFils);
    }
  }

  return personIds.map((personId) => ({
    personId,
    netFils: net.get(personId) ?? 0,
  }));
}

/**
 * Reduce balances to a short list of payments.
 *
 * Greedy largest-debtor-to-largest-creditor. Not provably the theoretical
 * minimum (that problem is NP-hard), but for the handful of people in a real
 * group it lands on the minimum in practice and always terminates with
 * everyone at zero. Four people net out in 2-3 transfers instead of 12.
 */
export function settle(balances: Balance[]): Transfer[] {
  const creditors = balances
    .filter((b) => b.netFils > 0)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.netFils - a.netFils);
  const debtors = balances
    .filter((b) => b.netFils < 0)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.netFils - b.netFils);

  const transfers: Transfer[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(credit.netFils, -debt.netFils);

    if (amount > 0) {
      transfers.push({
        fromPersonId: debt.personId,
        toPersonId: credit.personId,
        amountFils: amount,
      });
      credit.netFils -= amount;
      debt.netFils += amount;
    }

    if (credit.netFils === 0) ci++;
    if (debt.netFils === 0) di++;
  }

  return transfers;
}
