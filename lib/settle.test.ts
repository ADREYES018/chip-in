import { assertEquals } from "@std/assert";
import { computeBalances, settle } from "./settle.ts";
import type { Expense } from "./types.ts";

function expense(
  paidBy: string,
  amountFils: number,
  sharedBy: string[],
): Expense {
  return {
    id: crypto.randomUUID(),
    description: "test",
    amountFils,
    paidBy,
    sharedBy,
    createdAt: 0,
  };
}

Deno.test("one payer, split three ways", () => {
  const balances = computeBalances(
    ["adriel", "ina", "gerald"],
    [expense("adriel", 9000, ["adriel", "ina", "gerald"])],
  );
  assertEquals(balances, [
    { personId: "adriel", netFils: 6000 },
    { personId: "ina", netFils: -3000 },
    { personId: "gerald", netFils: -3000 },
  ]);

  const transfers = settle(balances);
  assertEquals(transfers.length, 2);
  assertEquals(transfers.every((t) => t.toPersonId === "adriel"), true);
  assertEquals(transfers.every((t) => t.amountFils === 3000), true);
});

Deno.test("three different payers net down to fewer transfers", () => {
  // Everyone shares everything; three separate payers.
  const people = ["adriel", "ina", "gerald"];
  const balances = computeBalances(people, [
    expense("adriel", 30000, people),
    expense("ina", 15000, people),
    expense("gerald", 6000, people),
  ]);

  // Total 51000 / 3 = 17000 each.
  assertEquals(balances, [
    { personId: "adriel", netFils: 13000 },
    { personId: "ina", netFils: -2000 },
    { personId: "gerald", netFils: -11000 },
  ]);

  const transfers = settle(balances);
  // Two debtors, one creditor: 2 transfers, not 6.
  assertEquals(transfers.length, 2);
  assertEquals(transfers.every((t) => t.toPersonId === "adriel"), true);
});

Deno.test("balances always sum to zero", () => {
  const people = ["a", "b", "c", "d"];
  const balances = computeBalances(people, [
    expense("a", 10000, people),
    expense("b", 3333, ["b", "c"]),
    expense("c", 777, people),
    expense("d", 1, ["a", "d"]),
  ]);
  assertEquals(balances.reduce((sum, b) => sum + b.netFils, 0), 0);
});

Deno.test("settle clears every balance to zero", () => {
  const people = ["a", "b", "c", "d"];
  const balances = computeBalances(people, [
    expense("a", 10000, people),
    expense("b", 3333, ["b", "c"]),
    expense("c", 777, people),
  ]);

  const net = new Map(balances.map((b) => [b.personId, b.netFils]));
  for (const t of settle(balances)) {
    net.set(t.fromPersonId, net.get(t.fromPersonId)! + t.amountFils);
    net.set(t.toPersonId, net.get(t.toPersonId)! - t.amountFils);
  }
  for (const remaining of net.values()) assertEquals(remaining, 0);
});

Deno.test("payer absorbs the rounding remainder", () => {
  // 100 fils across 3 people: payer takes 34, others 33.
  const balances = computeBalances(
    ["adriel", "ina", "gerald"],
    [expense("adriel", 100, ["adriel", "ina", "gerald"])],
  );
  assertEquals(balances, [
    { personId: "adriel", netFils: 66 },
    { personId: "ina", netFils: -33 },
    { personId: "gerald", netFils: -33 },
  ]);
});

Deno.test("expense shared by a subset leaves others untouched", () => {
  const balances = computeBalances(
    ["adriel", "ina", "gerald"],
    [expense("adriel", 5000, ["adriel", "ina"])],
  );
  assertEquals(balances, [
    { personId: "adriel", netFils: 2500 },
    { personId: "ina", netFils: -2500 },
    { personId: "gerald", netFils: 0 },
  ]);
});

Deno.test("a person who paid but is not in the split is owed in full", () => {
  // Adriel treats the other two: he pays, but does not consume.
  const balances = computeBalances(
    ["adriel", "ina", "gerald"],
    [expense("adriel", 8000, ["ina", "gerald"])],
  );
  assertEquals(balances, [
    { personId: "adriel", netFils: 8000 },
    { personId: "ina", netFils: -4000 },
    { personId: "gerald", netFils: -4000 },
  ]);
});

Deno.test("everyone settled produces no transfers", () => {
  const people = ["a", "b"];
  const balances = computeBalances(people, [
    expense("a", 1000, people),
    expense("b", 1000, people),
  ]);
  assertEquals(settle(balances), []);
});

Deno.test("no expenses produces zero balances and no transfers", () => {
  const balances = computeBalances(["a", "b"], []);
  assertEquals(balances, [
    { personId: "a", netFils: 0 },
    { personId: "b", netFils: 0 },
  ]);
  assertEquals(settle(balances), []);
});

Deno.test("expense referencing a removed person is ignored safely", () => {
  const balances = computeBalances(
    ["adriel", "ina"],
    [expense("adriel", 3000, ["adriel", "ina", "ghost"])],
  );
  // Ghost is filtered out, so the cost splits across the two who remain.
  assertEquals(balances, [
    { personId: "adriel", netFils: 1500 },
    { personId: "ina", netFils: -1500 },
  ]);
});

Deno.test("a settlement clears the debt it covers", () => {
  const people = ["adriel", "ina", "gerald"];
  const expenses = [expense("adriel", 9000, people)];
  // Ina owes 3000 and pays it.
  const balances = computeBalances(people, expenses, [
    {
      id: "s1",
      fromPersonId: "ina",
      toPersonId: "adriel",
      amountFils: 3000,
      createdAt: 0,
    },
  ]);
  assertEquals(balances, [
    { personId: "adriel", netFils: 3000 },
    { personId: "ina", netFils: 0 },
    { personId: "gerald", netFils: -3000 },
  ]);
  // Only Gerald is left to pay.
  assertEquals(settle(balances).length, 1);
});

Deno.test("settling everything leaves nobody owing anything", () => {
  const people = ["adriel", "ina", "gerald"];
  const expenses = [
    expense("adriel", 30000, people),
    expense("ina", 15000, people),
    expense("gerald", 6000, people),
  ];
  const outstanding = settle(computeBalances(people, expenses));
  const settlements = outstanding.map((t, n) => ({
    id: `s${n}`,
    fromPersonId: t.fromPersonId,
    toPersonId: t.toPersonId,
    amountFils: t.amountFils,
    createdAt: 0,
  }));

  const after = computeBalances(people, expenses, settlements);
  for (const b of after) assertEquals(b.netFils, 0, b.personId);
  assertEquals(settle(after), []);
});

Deno.test("a partial settlement leaves the remainder outstanding", () => {
  const people = ["adriel", "ina"];
  const balances = computeBalances(people, [expense("adriel", 10000, people)], [
    {
      id: "s1",
      fromPersonId: "ina",
      toPersonId: "adriel",
      amountFils: 2000,
      createdAt: 0,
    },
  ]);
  // Ina owed 5000, paid 2000.
  assertEquals(balances, [
    { personId: "adriel", netFils: 3000 },
    { personId: "ina", netFils: -3000 },
  ]);
});

Deno.test("a settlement naming a removed person is ignored", () => {
  const balances = computeBalances(["adriel", "ina"], [
    expense("adriel", 4000, ["adriel", "ina"]),
  ], [
    {
      id: "s1",
      fromPersonId: "ghost",
      toPersonId: "adriel",
      amountFils: 2000,
      createdAt: 0,
    },
  ]);
  // Only the payee half applies; the group still balances against itself.
  assertEquals(balances.find((b) => b.personId === "ina")!.netFils, -2000);
});
