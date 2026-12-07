import { assertEquals } from "@std/assert";

const originalOpenKv = Object.getOwnPropertyDescriptor(Deno, "openKv")!;
const realOpenKv = Deno.openKv;
Object.defineProperty(Deno, "openKv", {
  configurable: true,
  value: () => realOpenKv(":memory:"),
});
const { isAllowed } = await import("./actions.ts");
Object.defineProperty(Deno, "openKv", originalOpenKv);

const EVERY_ACTION = [
  "add-expense",
  "edit-expense",
  "remove-expense",
  "add-people",
  "add-person",
  "remove-person",
  "edit-person",
  "settle",
  "unsettle",
  "set-avatar",
  "claim-person",
  "unclaim-person",
  "release-claim",
];

Deno.test("owner may perform every action", () => {
  for (const action of EVERY_ACTION) {
    assertEquals(isAllowed("owner", action), true, action);
  }
});

Deno.test("share link may add an expense", () => {
  assertEquals(isAllowed("share", "add-expense"), true);
});

Deno.test("share link allows exactly the approved share actions", () => {
  assertEquals(EVERY_ACTION.filter((a) => isAllowed("share", a)), [
    "add-expense",
    "edit-expense",
    "remove-expense",
    "settle",
    "unsettle",
    "set-avatar",
    "claim-person",
    "unclaim-person",
  ]);
});

Deno.test("share link refuses owner-only actions", () => {
  for (
    const action of [
      "add-people",
      "add-person",
      "remove-person",
      "edit-person",
      "release-claim",
    ]
  ) {
    assertEquals(isAllowed("share", action), false, action);
  }
});

Deno.test("share link refuses an unrecognised action by default", () => {
  // The allowlist must fail closed: an action added later is refused on the
  // share surface until someone deliberately permits it.
  for (
    const action of [
      "",
      "rename-group",
      "delete-group",
      "export",
      "future-action",
    ]
  ) {
    assertEquals(isAllowed("share", action), false, action || "(empty)");
  }
});
