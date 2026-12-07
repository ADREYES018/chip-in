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
const { applyAction, runAction } = await import("./actions.ts");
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

Deno.test({
  name: "set-avatar changes the face and nothing else",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina"]);
    const read = async () => (await getGroup(id))!;
    const run = async (
      surface: "owner" | "share",
      fields: Record<string, string>,
    ) => await runAction(surface, await read(), form(fields));

    const personId = (await read()).people[0].id;
    const details = {
      action: "edit-person",
      personId,
      personName: "Ina",
      iban: "AE070331234567890123456",
      accountName: "Ina R",
    };
    await run("owner", details);
    const [before] = (await read()).people;

    const set = (avatar: string, who = personId) =>
      run("share", {
        action: "set-avatar",
        personId: who,
        avatar,
        // Smuggled fields must be ignored.
        personName: "Mallory",
        iban: "",
        accountName: "Mallory",
      });

    for (const avatar of ["01", "09", "10", "96"]) {
      assertEquals(await set(avatar), { status: "ok" });
      assertEquals((await read()).people, [{ ...before, avatar }]);
    }
    for (const bad of ["00", "97", "100", "1", "../x", "01.jpg", " 01"]) {
      assertEquals((await set(bad)).status, "invalid", bad);
    }
    assertEquals((await set("02", "nobody")).status, "invalid");
    assertEquals((await read()).people, [{ ...before, avatar: "96" }]);

    await run("owner", details);
    assertEquals((await read()).people[0].avatar, "96");

    await set("");
    assertEquals((await read()).people, [before]);
    assertEquals("avatar" in (await read()).people[0], false);
  },
});

Deno.test({
  name: "runAction reports rejected bills and ?just= markers",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina", "Gerald"]);
    const read = async () => (await getGroup(id))!;
    const run = async (
      surface: "owner" | "share",
      fields: Record<string, string>,
    ) => await runAction(surface, await read(), form(fields));
    const [ina, gerald] = (await read()).people;
    const bill = {
      action: "add-expense",
      description: "Dinner",
      amount: "90",
      paidBy: ina.id,
      sharedBy: `${ina.id},${gerald.id}`,
    };

    const bad = await run("share", { ...bill, amount: "nope" });
    assertEquals(bad.status, "invalid");
    assertEquals((await read()).expenses, []);

    const added = await run("share", bill);
    const [stored] = (await read()).expenses;
    assertEquals(added, { status: "ok", just: `bill:${stored.id}` });

    const edit = { ...bill, action: "edit-expense", expenseId: stored.id };
    assertEquals(await run("owner", edit), added);
    assertEquals(await run("owner", { ...edit, expenseId: "unknown" }), {
      status: "ok",
    });
    assertEquals(
      (await run("owner", { ...edit, amount: "" })).status,
      "invalid",
    );
    assertEquals(await run("share", edit), { status: "forbidden" });

    const settle = {
      action: "settle",
      fromPersonId: gerald.id,
      toPersonId: ina.id,
      amountFils: "4500",
    };
    assertEquals(await run("owner", { ...settle, amountFils: "0" }), {
      status: "ok",
    });
    assertEquals(await run("owner", settle), {
      status: "ok",
      just: `paid:${gerald.id}-${ina.id}`,
    });

    // The boolean wrapper the current routes use still refuses.
    assertEquals(
      await applyAction("share", await read(), form(settle)),
      false,
    );
  },
});

Deno.test({
  name: "category is allowlisted, and edit replaces it",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina"]);
    const read = async () => (await getGroup(id))!;
    const [ina] = (await read()).people;
    const run = async (fields: Record<string, string>) =>
      await runAction(
        "owner",
        await read(),
        form({
          description: "Latte",
          amount: "20",
          paidBy: ina.id,
          sharedBy: ina.id,
          ...fields,
        }),
      );
    const stored = async () => (await read()).expenses[0];

    await run({ action: "add-expense", category: "coffee" });
    assertEquals((await stored()).category, "coffee");
    const expenseId = (await stored()).id;
    const edit = { action: "edit-expense", expenseId };

    await run({ ...edit, category: "ride" });
    assertEquals((await stored()).category, "ride");
    for (const category of ["", "Food", "bribes", "constructor"]) {
      await run({ ...edit, category: "ride" });
      assertEquals((await run({ ...edit, category })).status, "ok");
      assertEquals("category" in await stored(), false, category);
    }
    await run({ ...edit, category: "stay" });
    await run(edit);
    assertEquals("category" in await stored(), false);
  },
});
