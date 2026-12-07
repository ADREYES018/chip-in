import { assertEquals, assertMatch, assertNotEquals } from "@std/assert";
import {
  canClaimPerson,
  canEditExpense,
  canSettleTransfer,
  canUnsettle,
  claimedPerson,
  hashDevice,
  makeDeviceCookieHeader,
  mintDeviceSecret,
  parseDeviceCookie,
  resolveActor,
  safeEqual,
} from "./claim.ts";
import type { Expense, Group, Person, Settlement } from "./types.ts";

const secret = "0123456789abcdef0123456789abcdef";
const person = (id: string, claimHash?: string): Person => ({
  id,
  name: id,
  iban: null,
  accountName: null,
  ...(claimHash ? { claimHash } : {}),
});
const group: Group = {
  id: "group",
  shareToken: "share",
  name: "Trip",
  people: [person("a", "hash-a"), person("b", "hash-b")],
  expenses: [],
  settlements: [],
  createdAt: 0,
};
const expense: Expense = {
  id: "e",
  description: "Dinner",
  amountFils: 1000,
  paidBy: "a",
  sharedBy: ["a"],
  createdAt: 0,
};
const settlement: Settlement = {
  id: "s",
  fromPersonId: "b",
  toPersonId: "a",
  amountFils: 100,
  createdAt: 0,
};

Deno.test("device cookie parser accepts only one valid lowercase hex secret", () => {
  assertEquals(parseDeviceCookie(`other=x; chip_in_device=${secret}`), secret);
  assertEquals(parseDeviceCookie(null), null);
  assertEquals(parseDeviceCookie("chip_in_device=bad"), null);
  assertEquals(
    parseDeviceCookie("chip_in_device=ABCDEF0123456789ABCDEF0123456789"),
    null,
  );
  assertEquals(
    parseDeviceCookie(`chip_in_device=bad; chip_in_device=${secret}`),
    null,
  );
});

Deno.test("minted device secrets are 128-bit lowercase hex", () => {
  const minted = mintDeviceSecret();
  assertMatch(minted, /^[0-9a-f]{32}$/);
  assertNotEquals(minted, mintDeviceSecret());
});

Deno.test("device cookie attributes distinguish HTTP and HTTPS", () => {
  assertEquals(
    makeDeviceCookieHeader(secret, false),
    `chip_in_device=${secret}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000`,
  );
  assertEquals(
    makeDeviceCookieHeader(secret, true),
    `chip_in_device=${secret}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000; Secure`,
  );
});

Deno.test("device hash is deterministic and scoped to group and secret", async () => {
  const hash = await hashDevice("g", secret);
  assertMatch(hash, /^[0-9a-f]{32}$/);
  assertEquals(await hashDevice("g", secret), hash);
  assertNotEquals(await hashDevice("other", secret), hash);
  assertNotEquals(
    await hashDevice("g", "fedcba9876543210fedcba9876543210"),
    hash,
  );
  const result = await resolveActor(
    new Request("http://local", {
      headers: { cookie: `chip_in_device=${secret}` },
    }),
    "g",
  );
  assertEquals(result.secret, secret);
  assertEquals(result.actor.deviceHash, hash);
});

Deno.test("safeEqual handles equality and invalid or unequal inputs", () => {
  assertEquals(safeEqual("abc", "abc"), true);
  assertEquals(safeEqual("abc", "abd"), false);
  assertEquals(safeEqual("abc", "ab"), false);
  assertEquals(safeEqual("", ""), false);
  assertEquals(safeEqual(undefined, "x"), false);
});

Deno.test("claimed person resolves only a matching device", () => {
  assertEquals(claimedPerson(group, { deviceHash: "hash-a" })?.id, "a");
  assertEquals(claimedPerson(group, { deviceHash: null }), null);
  assertEquals(claimedPerson(group, { deviceHash: "missing" }), null);
});

Deno.test("expense edit is owner-wide or restricted to its creator", () => {
  assertEquals(canEditExpense("owner", expense, { deviceHash: null }), true);
  assertEquals(
    canEditExpense("share", { ...expense, createdByHash: "hash-a" }, {
      deviceHash: "hash-a",
    }),
    true,
  );
  assertEquals(
    canEditExpense("share", { ...expense, createdByHash: "hash-a" }, {
      deviceHash: "hash-b",
    }),
    false,
  );
  assertEquals(
    canEditExpense("share", expense, { deviceHash: "hash-a" }),
    false,
  );
});

Deno.test("settlement permissions follow the claimed payee", () => {
  const actor = { deviceHash: "hash-a" };
  assertEquals(
    canSettleTransfer("owner", group, "b", { deviceHash: null }),
    true,
  );
  assertEquals(canSettleTransfer("share", group, "a", actor), true);
  assertEquals(canSettleTransfer("share", group, "b", actor), false);
  assertEquals(canUnsettle("share", group, settlement, actor), true);
  assertEquals(
    canUnsettle("owner", group, settlement, { deviceHash: null }),
    true,
  );
});

Deno.test("claim permission allows unclaimed or own claim on share", () => {
  assertEquals(
    canClaimPerson("share", person("new"), { deviceHash: "d" }),
    true,
  );
  assertEquals(
    canClaimPerson("share", person("a", "d"), { deviceHash: "d" }),
    true,
  );
  assertEquals(
    canClaimPerson("share", person("a", "other"), { deviceHash: "d" }),
    false,
  );
  assertEquals(
    canClaimPerson("share", person("new"), { deviceHash: null }),
    false,
  );
  assertEquals(
    canClaimPerson("owner", person("a", "other"), { deviceHash: null }),
    true,
  );
});
