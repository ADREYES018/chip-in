import type { Expense, Group, Person, Settlement, Surface } from "./types.ts";

export const DEVICE_COOKIE = "chip_in_device";

export interface Actor {
  deviceHash: string | null;
}

export function parseDeviceCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== DEVICE_COOKIE) {
      continue;
    }
    const value = part.slice(separator + 1).trim();
    return /^[0-9a-f]{32}$/.test(value) ? value : null;
  }
  return null;
}

export function mintDeviceSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function isHttpsRequest(req: Request): boolean {
  return req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ===
      "https" ||
    new URL(req.url).protocol === "https:";
}

export function makeDeviceCookieHeader(
  secret: string,
  secure: boolean,
): string {
  return `${DEVICE_COOKIE}=${secret}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${
    secure ? "; Secure" : ""
  }`;
}

export async function hashDevice(
  groupId: string,
  deviceSecret: string,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${groupId}:${deviceSecret}`),
  );
  return Array.from(
    new Uint8Array(digest).slice(0, 16),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function safeEqual(
  a: string | undefined,
  b: string | undefined,
): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

export async function resolveActor(
  req: Request,
  groupId: string,
): Promise<{ actor: Actor; secret: string | null }> {
  const secret = parseDeviceCookie(req.headers.get("cookie"));
  return {
    actor: { deviceHash: secret ? await hashDevice(groupId, secret) : null },
    secret,
  };
}

export function claimedPerson(group: Group, actor: Actor): Person | null {
  if (!actor.deviceHash) return null;
  const deviceHash = actor.deviceHash;
  return group.people.find((person) =>
    safeEqual(person.claimHash, deviceHash)
  ) ?? null;
}

export function canEditExpense(
  surface: Surface,
  expense: Expense,
  actor: Actor,
): boolean {
  return surface === "owner" ||
    (!!actor.deviceHash && safeEqual(expense.createdByHash, actor.deviceHash));
}

export function canSettleTransfer(
  surface: Surface,
  group: Group,
  toPersonId: string,
  actor: Actor,
): boolean {
  return surface === "owner" || claimedPerson(group, actor)?.id === toPersonId;
}

export function canUnsettle(
  surface: Surface,
  group: Group,
  settlement: Settlement,
  actor: Actor,
): boolean {
  return canSettleTransfer(surface, group, settlement.toPersonId, actor);
}

export function canClaimPerson(
  surface: Surface,
  person: Person,
  actor: Actor,
): boolean {
  return surface === "owner" || (!!actor.deviceHash &&
    (!person.claimHash || safeEqual(person.claimHash, actor.deviceHash)));
}
