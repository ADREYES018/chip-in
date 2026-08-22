// Money is integer fils (AED minor units) everywhere. Never floats.
// 1 AED = 100 fils.

/**
 * Parse a user-typed AED amount into integer fils.
 * Accepts "45", "45.5", "45.50", " 1,234.99 ". Returns null if unparseable
 * or not positive.
 */
export function parseAed(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [whole, frac = ""] = cleaned.split(".");
  const fils = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(fils) || fils <= 0) return null;
  return fils;
}

/** Format integer fils as a plain AED amount, e.g. 4550 -> "45.50". */
export function formatAed(fils: number): string {
  const negative = fils < 0;
  const abs = Math.abs(fils);
  const body = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

/**
 * Split an amount equally across `count` people.
 *
 * Integer division leaves a remainder of at most count-1 fils. Those extra
 * fils go to the first `remainder` shares, and callers order the list so the
 * payer sits first — the person who fronted the money absorbs the rounding
 * rather than being quietly short-changed.
 */
export function splitEqually(amountFils: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(amountFils / count);
  const remainder = amountFils - base * count;
  return Array.from(
    { length: count },
    (_, i) => (i < remainder ? base + 1 : base),
  );
}
