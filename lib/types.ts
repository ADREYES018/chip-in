export type Surface = "owner" | "share";

export interface Person {
  id: string;
  name: string;
  iban: string | null;
  accountName: string | null;
  /** Preset face "01".."96" (lib/avatars.ts). Absent means show initials. */
  avatar?: string;
  /** Server-only 32-char hex per-group device hash. Never send to islands/HTML. */
  claimHash?: string;
}

import type { Category } from "./categories.ts";

/** Absent on a stored expense means "equal". */
export type SplitMode = "equal" | "items" | "percent" | "shares" | "exact";

export interface ExpenseItem {
  id: string;
  name: string;
  amountFils: number;
  sharedBy: string[];
}

export interface Adjustment {
  kind: "tax" | "service" | "tip" | "discount";
  mode: "percent" | "amount";
  /** As entered: basis points for percent, fils for amount. */
  value: number;
  /**
   * Resolved size in fils, never negative (discount subtracts). Frozen at entry
   * so the pre-adjustment subtotal is recoverable from amountFils.
   */
  fils: number;
}

export interface Expense {
  id: string;
  description: string;
  /** Final total, adjustments included. Integer fils, never a float. */
  amountFils: number;
  paidBy: string;
  /** Every participating person id, whatever the split mode. */
  sharedBy: string[];
  splitMode?: SplitMode;
  /** Items mode only. */
  items?: ExpenseItem[];
  /** Per person id: basis points (percent), share count, or fils (exact). */
  weights?: Record<string, number>;
  adjustments?: Adjustment[];
  /** Server-only 32-char hex per-group device hash of who created this bill. */
  createdByHash?: string;
  /** Absent when none was picked. */
  category?: Category;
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
export type PersonRef = Pick<Person, "id" | "name" | "avatar">;
