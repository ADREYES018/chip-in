export interface Person {
  id: string;
  name: string;
  iban: string | null;
  accountName: string | null;
}

export interface Expense {
  id: string;
  description: string;
  /** Integer fils (AED minor units). Never a float. */
  amountFils: number;
  paidBy: string;
  /** Person ids the cost is split equally across. */
  sharedBy: string[];
  createdAt: number;
}

/**
 * A payment that actually happened, outside the app.
 *
 * Recorded rather than applied as a deletion: the expenses stay true to what
 * was spent, and settling is a separate fact layered on top. That keeps the
 * history honest and makes a mistaken settlement undoable.
 */
export interface Settlement {
  id: string;
  fromPersonId: string;
  toPersonId: string;
  amountFils: number;
  createdAt: number;
}

export interface Group {
  /** 128-bit hex. This is the owner URL — treat it as a secret. */
  id: string;
  /**
   * 128-bit hex, separate from id. The share URL: holders can view balances,
   * copy IBANs, and add an expense, but nothing destructive. See SHARE_ALLOWED
   * in lib/actions.ts for the authoritative list.
   */
  shareToken: string;
  name: string;
  people: Person[];
  expenses: Expense[];
  settlements: Settlement[];
  createdAt: number;
}

/**
 * The subset of a Person safe to hand to a client island.
 *
 * Island props are serialized into the page HTML, so anything passed to one is
 * public. Pass this, never Person, unless the island genuinely needs the rest.
 */
export type PersonRef = Pick<Person, "id" | "name">;
