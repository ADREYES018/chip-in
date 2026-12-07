import { assert, assertEquals } from "@std/assert";
import { breakdown, type ExpenseFields, parseExpense } from "./split.ts";
import { computeBalances } from "./settle.ts";
import { splitEqually } from "./money.ts";
import { parseNames } from "./names.ts";
import { applyAction } from "./actions.ts";
import type { Expense, Group } from "./types.ts";

const IDS = ["a", "b", "c"];

function fields(extra: Partial<ExpenseFields> = {}): ExpenseFields {
  return {
    description: "Dinner",
    amount: "100",
    paidBy: "b",
    sharedBy: "a,b,c",
    ...extra,
  };
}

function parsed(extra: Partial<ExpenseFields> = {}): Expense {
  const draft = parseExpense(fields(extra), IDS);
  assert(typeof draft !== "string", String(draft));
  return { ...draft, id: "e", createdAt: 0 };
}

function checkSums(expense: Expense, present: string[]) {
  const shares = breakdown(expense, present);
  const note = JSON.stringify({ expense, present });
  assertEquals(
    shares.reduce((s, p) => s + p.totalFils, 0),
    expense.amountFils,
    note,
  );
  for (const p of shares) {
    assert(Number.isInteger(p.totalFils) && p.totalFils >= 0, note);
    assertEquals(p.lines.reduce((s, l) => s + l.fils, 0), p.totalFils, note);
  }
  if (present.includes(expense.paidBy)) {
    const balances = computeBalances(present, [expense]);
    assertEquals(balances.reduce((s, b) => s + b.netFils, 0), 0, note);
  }
}

Deno.test("shares sum to the total in every mode, with extras and leavers", () => {
  const extras = [
    [],
    [{ kind: "tax", mode: "percent", value: "5" }],
    [
      { kind: "tax", mode: "percent", value: "5" },
      { kind: "service", mode: "percent", value: "12.75" },
      { kind: "tip", mode: "amount", value: "0.01" },
      { kind: "discount", mode: "amount", value: "0.01" },
    ],
    [{ kind: "discount", mode: "percent", value: "33.33" }],
  ];

  for (const fils of [3, 7, 101, 9999, 100003, 9_000_000_000_01]) {
    const amount = (fils / 100).toFixed(2);
    const third = Math.floor(fils / 3);
    const money = (n: number) => (n / 100).toFixed(2);
    const modes: Partial<ExpenseFields>[] = [
      { splitMode: "equal" },
      {
        splitMode: "percent",
        weights: JSON.stringify({ a: "33.33", b: "33.33", c: "33.34" }),
      },
      {
        splitMode: "shares",
        weights: JSON.stringify({ a: "7", b: "1", c: "3" }),
      },
      {
        splitMode: "exact",
        weights: JSON.stringify({
          a: money(third),
          b: money(third),
          c: money(fils - 2 * third),
        }),
      },
      {
        splitMode: "items",
        items: JSON.stringify([
          { name: "Shared", amount, sharedBy: IDS },
          { name: "Pair", amount: "0.05", sharedBy: ["a", "c"] },
          { name: "Solo", amount: "12.34", sharedBy: ["c"] },
        ]),
      },
    ];
    for (const mode of modes) {
      for (const extra of extras) {
        const expense = parsed({
          ...mode,
          amount,
          adjustments: JSON.stringify(extra),
        });
        for (const present of [IDS, ["a", "b"], ["b", "c"], ["a"]]) {
          checkSums(expense, present);
        }
      }
    }
  }
});

Deno.test("a legacy equal expense is unchanged", () => {
  const legacy: Expense = {
    id: "e",
    description: "old",
    amountFils: 101,
    paidBy: "c",
    sharedBy: IDS,
    createdAt: 0,
  };
  const shares = breakdown(legacy, IDS);
  assertEquals(shares.map((s) => s.personId), ["c", "a", "b"]);
  assertEquals(shares.map((s) => s.totalFils), splitEqually(101, 3));

  // Today's form posts no new fields and must store the same shape as before.
  assertEquals(parseExpense(fields({ splitMode: "", items: "" }), IDS), {
    description: "Dinner",
    amountFils: 10000,
    paidBy: "b",
    sharedBy: IDS,
  });
});

Deno.test("extras do not compound and follow each person's subtotal", () => {
  const expense = parsed({
    splitMode: "shares",
    weights: JSON.stringify({ a: "3", b: "1" }),
    sharedBy: "a,b",
    adjustments: JSON.stringify([
      { kind: "service", mode: "percent", value: "10" },
      { kind: "tax", mode: "percent", value: "5" },
      { kind: "discount", mode: "amount", value: "3" },
    ]),
  });
  assertEquals(expense.amountFils, 11200);
  const shares = breakdown(expense, IDS);
  assertEquals(shares.map((s) => [s.personId, s.totalFils]), [
    ["b", 2800],
    ["a", 8400],
  ]);
  assertEquals(shares[0].lines, [
    { label: "1 share", fils: 2500 },
    { label: "Service (10%)", fils: 250 },
    { label: "Tax (5%)", fils: 125 },
    { label: "Discount", fils: -75 },
  ]);
});

Deno.test("items mode derives the total and participants", () => {
  const expense = parsed({
    splitMode: "items",
    amount: "999",
    sharedBy: "",
    items: JSON.stringify([
      { name: "Steak", amount: "80", sharedBy: ["a"] },
      { name: "Fries", amount: "20", sharedBy: ["a", "c"] },
    ]),
  });
  assertEquals(expense.amountFils, 10000);
  assertEquals(expense.sharedBy, ["a", "c"]);
  assertEquals(breakdown(expense, IDS).map((s) => s.totalFils), [9000, 1000]);
  assertEquals(breakdown(expense, IDS)[1].lines, [
    { label: "Fries", fils: 1000, splitAmong: 2 },
  ]);
});

Deno.test("a removed person's portion spreads in proportion", () => {
  const expense = parsed({
    splitMode: "percent",
    weights: JSON.stringify({ a: "50", b: "20", c: "30" }),
  });
  assertEquals(
    breakdown(expense, ["b", "c"]).map((s) => s.totalFils),
    [4000, 6000],
  );
});

Deno.test("zero or blank weight leaves that person out", () => {
  const expense = parsed({
    splitMode: "shares",
    weights: JSON.stringify({ a: "2", b: "0" }),
  });
  assertEquals(expense.sharedBy, ["a"]);
  assertEquals(expense.weights, { a: 2 });
});

Deno.test("invalid input returns a message", () => {
  const bad: Partial<ExpenseFields>[] = [
    { description: " " },
    { paidBy: "ghost" },
    { sharedBy: "" },
    { sharedBy: "a,ghost" },
    { amount: "0" },
    { splitMode: "magic" },
    { splitMode: "percent", weights: '{"a":"99.99"}' },
    { splitMode: "exact", weights: '{"a":"99"}' },
    { splitMode: "shares", weights: '{"a":"1.5"}' },
    { splitMode: "shares", weights: "{}" },
    { splitMode: "shares", weights: "not json" },
    { splitMode: "items", items: "[]" },
    { splitMode: "items", items: "[null]" },
    {
      splitMode: "items",
      items: JSON.stringify(
        Array(51).fill({ name: "x", amount: "1", sharedBy: ["a"] }),
      ),
    },
    { adjustments: "{}" },
    { adjustments: '[{"kind":"toString","mode":"amount","value":"1"}]' },
    { adjustments: '[{"kind":"discount","mode":"percent","value":"100"}]' },
    { adjustments: '[{"kind":"tip","mode":"amount","value":"-1"}]' },
  ];
  for (const extra of bad) {
    assertEquals(
      typeof parseExpense(fields(extra), IDS),
      "string",
      JSON.stringify(extra),
    );
  }
});

Deno.test("names are split, trimmed, capped and deduped", () => {
  assertEquals(
    parseNames(` Ina, gerald\nINA,,\n${"x".repeat(50)}`, ["Gerald"]),
    ["Ina", "x".repeat(40)],
  );
  assertEquals(
    parseNames("Adriel Maya, Sam\nLeo"),
    ["Adriel", "Maya", "Sam", "Leo"],
  );
});

Deno.test("share surface is refused add-people", async () => {
  const group: Group = {
    id: "none",
    shareToken: "none",
    name: "g",
    people: [],
    expenses: [],
    settlements: [],
    createdAt: 0,
  };
  const form = new FormData();
  form.set("action", "add-people");
  form.set("names", "Mallory");
  assertEquals(await applyAction("share", group, form), false);
});
