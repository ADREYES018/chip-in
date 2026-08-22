/** Strip spaces and uppercase. Storage form. */
export function normalizeIban(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/**
 * Loose structural check: 2 letters, 2 digits, then 11-30 alphanumerics.
 * Deliberately not a mod-97 checksum — a typo'd IBAN fails at the bank, and
 * rejecting a valid-but-unusual one is worse here than accepting a bad one.
 */
export function looksLikeIban(raw: string): boolean {
  return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(normalizeIban(raw));
}

/** Group into 4s for reading: "AE070331234567890123456". */
export function formatIban(raw: string): string {
  return normalizeIban(raw).replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Masked form: "AE07 •••• 3456".
 *
 * Currently unused. The UI moved to a copy-only button that never renders the
 * number, so nothing calls this. Kept because a future view that wants to show
 * which account is being paid, without exposing it, needs exactly this.
 *
 * Keeps the country/check prefix and the last 4 so the owner can tell whose
 * account it is. Deliberately short — a mask long enough to mirror the real
 * length overflows a phone-width row and truncates away the last 4, which is
 * the only identifying part.
 */
export function maskIban(raw: string): string {
  const clean = normalizeIban(raw);
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 4)} •••• ${clean.slice(-4)}`;
}
