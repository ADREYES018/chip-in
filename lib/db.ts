import type { Expense, Group, Person, Settlement } from "./types.ts";
import { parseNames } from "./names.ts";
import { safeEqual } from "./claim.ts";

const kv = await Deno.openKv();

/** 128-bit hex. Used for both group ids and share tokens, so a URL is unguessable. */
export function randomToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function shortId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function newPerson(name: string): Person {
  return { id: shortId(), name, iban: null, accountName: null };
}

export async function createGroup(
  name: string,
  names: string[] = [],
): Promise<Group> {
  const group: Group = {
    id: randomToken(),
    shareToken: randomToken(),
    name,
    people: parseNames(names.join("\n")).map(newPerson),
    expenses: [],
    settlements: [],
    createdAt: Date.now(),
  };
  await kv.atomic()
    .set(["group", group.id], group)
    .set(["group_by_share", group.shareToken], group.id)
    .commit();
  return group;
}

export async function getGroup(id: string): Promise<Group | null> {
  const entry = await kv.get<Group>(["group", id]);
  if (!entry.value) return null;
  // Groups created before settlements existed have no such field. Default it
  // on read so old groups keep working without a migration pass.
  return { ...entry.value, settlements: entry.value.settlements ?? [] };
}

export async function getGroupByShareToken(
  token: string,
): Promise<Group | null> {
  const idEntry = await kv.get<string>(["group_by_share", token]);
  if (!idEntry.value) return null;
  return await getGroup(idEntry.value);
}

async function putGroup(group: Group): Promise<void> {
  await kv.set(["group", group.id], group);
}

export async function addPerson(
  groupId: string,
  name: string,
  iban: string | null,
  accountName: string | null,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  const person: Person = { id: shortId(), name, iban, accountName };
  group.people.push(person);
  await putGroup(group);
}

/** Bulk add by name. One write, deduped against the group as stored now. */
export async function addPeople(groupId: string, raw: string): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  const names = parseNames(raw, group.people.map((p) => p.name));
  if (names.length === 0) return;
  group.people.push(...names.map(newPerson));
  await putGroup(group);
}

export async function updatePerson(
  groupId: string,
  personId: string,
  fields: Partial<Omit<Person, "id">>,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  const person = group.people.find((p) => p.id === personId);
  if (!person) return;
  Object.assign(person, fields);
  await putGroup(group);
}

const ALLOWED_AVATAR_MIMES = new Set(["image/jpeg", "image/webp", "image/png"]);
const MAX_AVATAR_BYTES = 48 * 1024;

/** Set or clear (null) a person's face. Touches no other field. */
export async function setAvatar(
  groupId: string,
  personId: string,
  avatar: string | null,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  const person = group.people.find((p) => p.id === personId);
  if (!person) return;
  // Delete, not undefined: cleared must look the same as never set.
  if (avatar === null) delete person.avatar;
  else person.avatar = avatar;
  await putGroup(group);
  await kv.delete(["avatar", groupId, personId]);
}

/** Store a resized custom avatar in KV outside the 64 KiB group record. */
export async function setCustomAvatar(
  groupId: string,
  personId: string,
  mime: string,
  bytes: Uint8Array,
): Promise<boolean> {
  if (
    !ALLOWED_AVATAR_MIMES.has(mime) || bytes.byteLength === 0 ||
    bytes.byteLength > MAX_AVATAR_BYTES
  ) {
    return false;
  }
  const group = await getGroup(groupId);
  if (!group) return false;
  const person = group.people.find((p) => p.id === personId);
  if (!person) return false;
  const ver = Date.now().toString(36);
  await kv.set(["avatar", groupId, personId], { mime, bytes });
  person.avatar = `/api/${group.shareToken}/avatar?person=${personId}&v=${ver}`;
  await putGroup(group);
  return true;
}

export async function getCustomAvatar(
  groupId: string,
  personId: string,
): Promise<{ mime: string; bytes: Uint8Array } | null> {
  const entry = await kv.get<{ mime: string; bytes: Uint8Array }>([
    "avatar",
    groupId,
    personId,
  ]);
  return entry.value ?? null;
}

/**
 * Remove a person. Their expenses stay: deleting them would silently rewrite
 * history and change what everyone else owes. computeBalances ignores ids that
 * are no longer in the group.
 */
export async function removePerson(
  groupId: string,
  personId: string,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  group.people = group.people.filter((p) => p.id !== personId);
  await putGroup(group);
}

/** Returns the new expense id, or null if the group is gone. */
export async function addExpense(
  groupId: string,
  expense: Omit<Expense, "id" | "createdAt">,
  createdByHash?: string,
): Promise<string | null> {
  const group = await getGroup(groupId);
  if (!group) return null;
  const id = shortId();
  group.expenses.push({
    ...expense,
    id,
    createdAt: Date.now(),
    ...(createdByHash ? { createdByHash } : {}),
  });
  await putGroup(group);
  return id;
}

/**
 * Replace an expense in place, keeping its id and createdAt. False if there was
 * nothing to replace.
 */
export async function updateExpense(
  groupId: string,
  expenseId: string,
  expense: Omit<Expense, "id" | "createdAt">,
): Promise<boolean> {
  const group = await getGroup(groupId);
  if (!group) return false;
  const i = group.expenses.findIndex((e) => e.id === expenseId);
  if (i === -1) return false;
  const { id, createdAt, createdByHash } = group.expenses[i];
  group.expenses[i] = {
    ...expense,
    id,
    createdAt,
    ...(createdByHash !== undefined ? { createdByHash } : {}),
  };
  await putGroup(group);
  return true;
}

export async function addSettlement(
  groupId: string,
  settlement: Omit<Settlement, "id" | "createdAt">,
): Promise<string | null> {
  const group = await getGroup(groupId);
  if (!group) return null;
  const id = shortId();
  group.settlements.push({
    ...settlement,
    id,
    createdAt: Date.now(),
  });
  await putGroup(group);
  return id;
}

export async function claimPerson(
  groupId: string,
  personId: string,
  deviceHash: string,
  allowOverride = true,
): Promise<boolean> {
  const key = ["group", groupId];
  for (let attempt = 0; attempt < 3; attempt++) {
    const entry = await kv.get<Group>(key);
    if (!entry.value) return false;
    const group: Group = {
      ...entry.value,
      settlements: entry.value.settlements ?? [],
    };
    const person = group.people.find((p) => p.id === personId);
    if (!person) return false;
    if (
      !allowOverride && person.claimHash &&
      !safeEqual(person.claimHash, deviceHash)
    ) {
      return false;
    }
    for (const other of group.people) {
      if (other !== person && safeEqual(other.claimHash, deviceHash)) {
        delete other.claimHash;
      }
    }
    person.claimHash = deviceHash;
    const res = await kv.atomic().check(entry).set(key, group).commit();
    if (res.ok) return true;
  }
  return false;
}

export async function unclaimPerson(
  groupId: string,
  personId: string,
  deviceHash: string,
): Promise<boolean> {
  const group = await getGroup(groupId);
  if (!group) return false;
  const person = group.people.find((p) => p.id === personId);
  if (!person || !safeEqual(person.claimHash, deviceHash)) return false;
  delete person.claimHash;
  await putGroup(group);
  return true;
}

export async function releaseClaim(
  groupId: string,
  personId: string,
): Promise<boolean> {
  const group = await getGroup(groupId);
  if (!group) return false;
  const person = group.people.find((p) => p.id === personId);
  if (!person) return false;
  delete person.claimHash;
  await putGroup(group);
  return true;
}

export async function removeSettlement(
  groupId: string,
  settlementId: string,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  group.settlements = group.settlements.filter((s) => s.id !== settlementId);
  await putGroup(group);
}

export async function removeExpense(
  groupId: string,
  expenseId: string,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  group.expenses = group.expenses.filter((e) => e.id !== expenseId);
  await putGroup(group);
}
