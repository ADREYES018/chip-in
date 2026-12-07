import { assertEquals } from "@std/assert";

// db.ts opens KV on import, so redirect it to memory first. This keeps the
// test off the local dev database.
const original = Object.getOwnPropertyDescriptor(Deno, "openKv")!;
const openKv = Deno.openKv;
Object.defineProperty(Deno, "openKv", {
  configurable: true,
  value: () => openKv(":memory:"),
});
const { createGroup, getGroup } = await import("./db.ts");
const { applyAction } = await import("./actions.ts");
Object.defineProperty(Deno, "openKv", original);

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}

// The KV handle lives as long as the module, so resource checks are off.
Deno.test({
  name: "create, add people, add and edit an expense",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina", " ina ", "Gerald"]);
    const read = async () => (await getGroup(id))!;
    const run = async (
      surface: "owner" | "share",
      fields: Record<string, string>,
    ) => await applyAction(surface, await read(), form(fields));

    await run("owner", { action: "add-people", names: "GERALD, Adriel" });
    const [ina, gerald, adriel] = (await read()).people;
    assertEquals([ina.name, gerald.name, adriel.name], [
      "Ina",
      "Gerald",
      "Adriel",
    ]);

    const fields = {
      description: "Dinner",
      amount: "90",
      paidBy: ina.id,
      sharedBy: `${ina.id},${gerald.id}`,
    };
    await run("share", {
      ...fields,
      action: "add-expense",
      splitMode: "shares",
      weights: JSON.stringify({ [ina.id]: "2", [gerald.id]: "1" }),
    });
    const [before] = (await read()).expenses;
    const edit = {
      ...fields,
      action: "edit-expense",
      expenseId: before.id,
      amount: "50",
    };

    assertEquals(await run("share", edit), false);
    await run("owner", { ...edit, expenseId: "unknown" });
    await run("owner", { ...edit, amount: "nope" });
    assertEquals((await read()).expenses, [before]);

    await run("owner", edit);
    // Replaced, not merged: the old split mode and weights are gone.
    assertEquals((await read()).expenses, [{
      id: before.id,
      createdAt: before.createdAt,
      description: "Dinner",
      amountFils: 5000,
      paidBy: ina.id,
      sharedBy: [ina.id, gerald.id],
    }]);
  },
});
