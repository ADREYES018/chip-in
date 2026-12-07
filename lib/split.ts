// Who owes what on one expense, and validation of the add-expense form.
// Pure on purpose: islands import this, so it must never reach db.ts.

import type { Adjustment, Expense, ExpenseItem, SplitMode } from "./types.ts";
import { formatAed, parseAed } from "./money.ts";
import { isCategory } from "./categories.ts";

export interface BreakdownLine {
  label: string;
  /** Negative for a discount. */
  fils: number;
  /** How many people the thing was divided between. */
  splitAmong?: number;
}

export interface PersonShare {
  personId: string;
  lines: BreakdownLine[];
  totalFils: number;
}

export interface ExpenseFields {
  description: string;
  amount: string;
  paidBy: string;
  /** Comma separated person ids. Ignored in items mode. */
  sharedBy: string;
  splitMode?: string;
  /** JSON: [{name, amount: "12.50", sharedBy: [id]}] */
  items?: string;
  /** JSON: {id: "as typed"} */
  weights?: string;
  /** JSON: [{kind, mode, value: "10"}] */
  adjustments?: string;
  /** See lib/categories.ts. Anything else is dropped, not rejected. */
  category?: string;
}

export type ExpenseDraft = Omit<Expense, "id" | "createdAt">;

// A whole group is one Deno KV value, capped at 64 KiB, and share-link holders
// can add expenses. Keep any single one bounded.
const MAX_ITEMS = 50;

const MODES: SplitMode[] = ["equal", "items", "percent", "shares", "exact"];
const KINDS = {
  tax: "Tax",
  service: "Service",
  tip: "Tip",
  discount: "Discount",
};

/**
 * Divide `total` in proportion to `weights`. Rounds down, then hands out the
 * leftover fils one each from the front, skipping zero weights. Callers put the
 * payer first. With equal weights this is exactly splitEqually.
 */
function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + BigInt(w), 0n);
  const shares = weights.map((w) => Number(BigInt(total) * BigInt(w) / sum));
  let left = total - shares.reduce((s, n) => s + n, 0);
  return shares.map((n, i) => weights[i] > 0 && left-- > 0 ? n + 1 : n);
}

function signed(a: Adjustment): number {
  return a.kind === "discount" ? -a.fils : a.fils;
}

/** 3350 -> "33.5" */
function percentText(basisPoints: number): string {
  return formatAed(basisPoints).replace(/\.?0+$/, "");
}

/**
 * Per-person breakdown, payer first. totalFils across the result sums to
 * amountFils, and each person's lines sum to their totalFils. Ids no longer in
 * `presentIds` drop out and their portion spreads over those who remain.
 * Empty when no participant remains.
 */
export function breakdown(
  expense: Pick<
    Expense,
    | "amountFils"
    | "paidBy"
    | "sharedBy"
    | "splitMode"
    | "items"
    | "weights"
    | "adjustments"
  >,
  presentIds: Iterable<string>,
): PersonShare[] {
  const present = new Set(presentIds);
  const here = expense.sharedBy.filter((id) => present.has(id));
  const ids = [
    ...here.filter((id) => id === expense.paidBy),
    ...here.filter((id) => id !== expense.paidBy),
  ];
  if (ids.length === 0) return [];

  const mode = expense.splitMode ?? "equal";
  const adjustments = expense.adjustments ?? [];
  const subtotal = adjustments.reduce(
    (s, a) => s - signed(a),
    expense.amountFils,
  );
  const lines: BreakdownLine[][] = ids.map(() => []);
  let base: number[];
  let weights: number[];

  if (mode === "items") {
    base = ids.map(() => 0);
    for (const item of expense.items ?? []) {
      let among = ids.filter((id) => item.sharedBy.includes(id));
      // Everyone who had it has left: the others cover it.
      if (among.length === 0) among = ids;
      const shares = allocate(item.amountFils, among.map(() => 1));
      among.forEach((id, j) => {
        const i = ids.indexOf(id);
        base[i] += shares[j];
        lines[i].push({
          label: item.name,
          fils: shares[j],
          splitAmong: among.length,
        });
      });
    }
    weights = base;
  } else {
    weights = ids.map((id) =>
      mode === "equal" ? 1 : expense.weights?.[id] ?? 0
    );
    if (weights.every((w) => w === 0)) weights = ids.map(() => 1);
    base = allocate(subtotal, weights);
    ids.forEach((id, i) => {
      const w = expense.weights?.[id] ?? 0;
      lines[i].push(
        mode === "percent"
          ? { label: `${percentText(w)}% share`, fils: base[i] }
          : mode === "shares"
          ? { label: w === 1 ? "1 share" : `${w} shares`, fils: base[i] }
          : mode === "exact"
          ? { label: "Exact amount", fils: base[i] }
          : { label: "Equal share", fils: base[i], splitAmong: ids.length },
      );
    });
  }

  // Splitting the final total by the same weights makes adjustments
  // proportional to each subtotal without rounding each one separately.
  const totals = allocate(expense.amountFils, weights);

  return ids.map((personId, i) => {
    // The last adjustment line takes up any rounding, so lines match the total.
    let rest = totals[i] - base[i];
    adjustments.forEach((a, k) => {
      const fils = k === adjustments.length - 1
        ? rest
        : Math.trunc(signed(a) * base[i] / subtotal);
      rest -= fils;
      if (fils === 0) return;
      const rate = a.mode === "percent" ? ` (${percentText(a.value)}%)` : "";
      lines[i].push({ label: `${KINDS[a.kind]}${rate}`, fils });
    });
    return { personId, lines: lines[i], totalFils: totals[i] };
  });
}

/** Like parseAed, but blank and zero mean 0. Null if unreadable. */
function parseZeroOk(input: string): number | null {
  return /^\s*(0+(\.0{1,2})?)?\s*$/.test(input) ? 0 : parseAed(input);
}

function json(text: string | undefined, fallback: unknown): unknown {
  if (!text) return fallback;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate the add-expense fields. Returns the expense to store, or a message
 * fit to show the user. The total is always computed here.
 */
export function parseExpense(
  fields: ExpenseFields,
  knownIds: string[],
): ExpenseDraft | string {
  const known = new Set(knownIds);
  const description = fields.description.trim().slice(0, 80);
  if (description === "") return "Say what it was";
  if (!known.has(fields.paidBy)) return "Pick who paid";

  const mode = (fields.splitMode || "equal") as SplitMode;
  if (!MODES.includes(mode)) return "Unknown split type";

  let sharedBy = [...new Set(fields.sharedBy.split(",").filter((p) => p))];
  let items: ExpenseItem[] | undefined;
  let weights: Record<string, number> | undefined;
  let subtotal: number;

  if (mode === "items") {
    const raw = json(fields.items, []);
    if (!Array.isArray(raw)) return "Could not read the items";
    if (raw.length === 0) return "Add at least one item";
    if (raw.length > MAX_ITEMS) return `Keep it to ${MAX_ITEMS} items`;

    items = [];
    for (const [n, item] of raw.entries()) {
      if (!isRecord(item)) return "Could not read the items";
      const name = String(item.name ?? "").trim().slice(0, 40);
      if (name === "") return `Item ${n + 1} needs a name`;
      const amountFils = parseAed(String(item.amount ?? ""));
      if (amountFils === null) return `Enter an amount for ${name}`;
      const among = Array.isArray(item.sharedBy)
        ? [...new Set(item.sharedBy.map(String))]
        : [];
      if (among.length === 0) return `Pick who had ${name}`;
      if (!among.every((p) => known.has(p))) {
        return `${name} includes someone not in the group`;
      }
      items.push({ id: String(n + 1), name, amountFils, sharedBy: among });
    }
    subtotal = items.reduce((s, i) => s + i.amountFils, 0);
    sharedBy = knownIds.filter((id) =>
      items!.some((i) => i.sharedBy.includes(id))
    );
  } else {
    if (sharedBy.length === 0) return "Pick at least one person";
    if (!sharedBy.every((p) => known.has(p))) {
      return "The split includes someone not in the group";
    }
    const amount = parseAed(fields.amount);
    if (amount === null) return "Enter an amount like 45.50";
    subtotal = amount;

    if (mode !== "equal") {
      const raw = json(fields.weights, {});
      if (!isRecord(raw)) return "Could not read the split";
      weights = {};
      for (const id of sharedBy) {
        const text = String(raw[id] ?? "").trim();
        const w = mode === "shares"
          ? (/^\d{0,4}$/.test(text) ? Number(text) : null)
          : parseZeroOk(text);
        if (w === null) {
          return mode === "shares"
            ? "Shares are whole numbers up to 9999"
            : "Enter numbers like 12.50";
        }
        if (w > 0) weights[id] = w;
      }
      sharedBy = sharedBy.filter((id) => Object.hasOwn(weights!, id));

      const sum = Object.values(weights).reduce((s, w) => s + w, 0);
      if (mode === "percent" && sum !== 10000) {
        return `Percentages add up to ${percentText(sum) || "0"}%, not 100%`;
      }
      if (mode === "exact" && sum !== subtotal) {
        return `Exact amounts add up to ${formatAed(sum)}, not ${
          formatAed(subtotal)
        }`;
      }
      if (sum === 0) return "Give at least one person a share";
    }
  }

  const raw = json(fields.adjustments, []);
  if (!Array.isArray(raw)) return "Could not read the extras";
  const adjustments: Adjustment[] = [];
  for (const entry of raw) {
    if (
      !isRecord(entry) ||
      !Object.hasOwn(KINDS, String(entry.kind)) ||
      (entry.mode !== "percent" && entry.mode !== "amount")
    ) {
      return "Could not read the extras";
    }
    const kind = entry.kind as Adjustment["kind"];
    const value = parseZeroOk(String(entry.value ?? ""));
    if (value === null) return `Enter a number for ${kind}`;
    if (value === 0) continue;
    if (adjustments.some((a) => a.kind === kind)) {
      return `Only one ${kind} per expense`;
    }
    const fils = entry.mode === "amount"
      ? value
      : Number((BigInt(subtotal) * BigInt(value) + 5000n) / 10000n);
    adjustments.push({ kind, mode: entry.mode, value, fils });
  }

  const amountFils = adjustments.reduce((s, a) => s + signed(a), subtotal);
  if (amountFils <= 0) return "The total must be more than zero";
  if (!Number.isSafeInteger(amountFils)) return "That amount is too large";

  return {
    description,
    amountFils,
    paidBy: fields.paidBy,
    sharedBy,
    ...(mode === "equal" ? {} : { splitMode: mode }),
    ...(items ? { items } : {}),
    ...(weights ? { weights } : {}),
    ...(adjustments.length > 0 ? { adjustments } : {}),
    ...(isCategory(fields.category) ? { category: fields.category } : {}),
  };
}
