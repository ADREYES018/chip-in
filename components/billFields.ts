import type { Expense } from "../lib/types.ts";
import type { ExpenseFields } from "../lib/split.ts";
import { formatAed } from "../lib/money.ts";

/** 3350 -> "33.5", 1000 -> "10". */
const percent = (basisPoints: number) =>
  formatAed(basisPoints).replace(/\.?0+$/, "");

/**
 * A stored expense back into the strings the form holds, so that saving an
 * untouched edit stores the same thing. People who have left are dropped,
 * because parseExpense refuses unknown ids.
 */
export function fieldsFromExpense(
  e: Expense,
  presentIds: string[],
): ExpenseFields {
  const present = (ids: string[]) =>
    ids.filter((id) => presentIds.includes(id));
  const mode = e.splitMode ?? "equal";
  const sharedBy = present(e.sharedBy);
  const adjustments = e.adjustments ?? [];
  // The form holds the amount before extras.
  const subtotal = adjustments.reduce(
    (sum, a) => sum - (a.kind === "discount" ? -a.fils : a.fils),
    e.amountFils,
  );
  const weight = (n: number) =>
    mode === "shares"
      ? String(n)
      : mode === "percent"
      ? percent(n)
      : formatAed(n);

  return {
    description: e.description,
    amount: mode === "items" ? "" : formatAed(subtotal),
    paidBy: presentIds.includes(e.paidBy) ? e.paidBy : "",
    sharedBy: sharedBy.join(","),
    splitMode: mode,
    items: JSON.stringify((e.items ?? []).map((item) => {
      const among = present(item.sharedBy);
      return {
        name: item.name,
        amount: formatAed(item.amountFils),
        // Everyone who had it has left: breakdown spreads it over the rest.
        sharedBy: among.length > 0 ? among : sharedBy,
      };
    })),
    weights: JSON.stringify(Object.fromEntries(
      presentIds.map((id) => {
        const n = e.weights?.[id];
        return [id, n ? weight(n) : ""];
      }),
    )),
    adjustments: JSON.stringify(adjustments.map((a) => ({
      kind: a.kind,
      mode: a.mode,
      value: a.mode === "percent" ? percent(a.value) : formatAed(a.value),
    }))),
  };
}
