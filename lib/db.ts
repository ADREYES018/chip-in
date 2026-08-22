import type { Expense, Group, Person, Settlement } from "./types.ts";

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

export async function createGroup(name: string): Promise<Group> {
  const group: Group = {
    id: randomToken(),
    shareToken: randomToken(),
    name,
    people: [],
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

export async function addExpense(
  groupId: string,
  expense: Omit<Expense, "id" | "createdAt">,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  group.expenses.push({ ...expense, id: shortId(), createdAt: Date.now() });
  await putGroup(group);
}

export async function addSettlement(
  groupId: string,
  settlement: Omit<Settlement, "id" | "createdAt">,
): Promise<void> {
  const group = await getGroup(groupId);
  if (!group) return;
  group.settlements.push({
    ...settlement,
    id: shortId(),
    createdAt: Date.now(),
  });
  await putGroup(group);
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
