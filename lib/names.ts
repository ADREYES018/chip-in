/**
 * Names from a space, comma, or newline separated string: trimmed, cut to 40
 * characters, deduped case-insensitively against `existing` and each other.
 */
export function parseNames(raw: string, existing: string[] = []): string[] {
  const seen = new Set(existing.map((n) => n.toLowerCase()));
  const names: string[] = [];
  for (const part of raw.split(/[\s,]+/)) {
    const name = part.trim().slice(0, 40).trim();
    if (name === "" || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    names.push(name);
  }
  return names;
}
