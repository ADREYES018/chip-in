import { assertEquals } from "@std/assert";
import { isAllowed } from "./actions.ts";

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
];

Deno.test("owner may perform every action", () => {
  for (const action of EVERY_ACTION) {
    assertEquals(isAllowed("owner", action), true, action);
  }
});

Deno.test("share link may add an expense", () => {
  assertEquals(isAllowed("share", "add-expense"), true);
});

Deno.test("share link allows exactly add-expense and set-avatar", () => {
  assertEquals(EVERY_ACTION.filter((a) => isAllowed("share", a)), [
    "add-expense",
    "set-avatar",
  ]);
});

Deno.test("share link may not perform any destructive action", () => {
  for (
    const action of [
      "remove-expense",
      "add-person",
      "remove-person",
      "edit-person",
      "settle",
      "unsettle",
    ]
  ) {
    assertEquals(isAllowed("share", action), false, action);
  }
});

Deno.test("share link refuses an unrecognised action by default", () => {
  // The allowlist must fail closed: an action added later is refused on the
  // share surface until someone deliberately permits it.
  for (const action of ["", "rename-group", "delete-group", "export"]) {
    assertEquals(isAllowed("share", action), false, action || "(empty)");
  }
});
