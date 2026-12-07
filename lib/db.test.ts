import { assertEquals } from "@std/assert";

// db.ts opens KV on import, so redirect it to memory first. This keeps the
// test off the local dev database.
const original = Object.getOwnPropertyDescriptor(Deno, "openKv")!;
const openKv = Deno.openKv;
Object.defineProperty(Deno, "openKv", {
  configurable: true,
  value: () => openKv(":memory:"),
});
const { addExpense, createGroup, getGroup } = await import("./db.ts");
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
    const paid = await run("owner", settle);
    assertEquals(paid.status, "ok");
    assertEquals(
      paid.status === "ok" ? paid.just : undefined,
      `paid:${(await read()).settlements[0].id}`,
    );

    // The boolean wrapper the current routes use still refuses.
    assertEquals(
      await applyAction("share", await read(), form(settle)),
      false,
    );
  },
});

Deno.test({
  name: "share claims restrict settlements and owner can override and release",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina", "Ben"]);
    const read = async () => (await getGroup(id))!;
    const [a, b] = (await read()).people;
    const actorA = { deviceHash: "a".repeat(32) };
    const actorB = { deviceHash: "b".repeat(32) };
    let readGroup = await read();
    const run = (
      surface: "owner" | "share",
      fields: Record<string, string>,
      actor = actorA,
    ) => runAction(surface, readGroup, form(fields), actor);

    assertEquals(
      await run("share", { action: "claim-person", personId: a.id }),
      { status: "ok" },
    );
    readGroup = await read();
    assertEquals(
      await run("share", { action: "claim-person", personId: a.id }, actorB),
      { status: "forbidden" },
    );
    const settleA = {
      action: "settle",
      fromPersonId: b.id,
      toPersonId: a.id,
      amountFils: "500",
    };
    const paidA = await run("share", settleA);
    assertEquals(paidA.status, "ok");
    assertEquals(
      paidA.status === "ok" ? paidA.just : undefined,
      `paid:${(await read()).settlements[0].id}`,
    );
    readGroup = await read();
    assertEquals(await run("share", { ...settleA, toPersonId: b.id }), {
      status: "forbidden",
    });
    const settlementId = readGroup.settlements[0].id;
    assertEquals(
      await run("share", { action: "unsettle", settlementId }, actorB),
      { status: "forbidden" },
    );
    assertEquals(await run("share", { action: "unsettle", settlementId }), {
      status: "ok",
    });
    assertEquals((await read()).settlements.length, 0);

    readGroup = await read();
    assertEquals(
      await run("owner", { action: "claim-person", personId: a.id }, actorB),
      { status: "ok" },
    );
    readGroup = await read();
    assertEquals(
      await run("owner", { action: "release-claim", personId: a.id }),
      { status: "ok" },
    );
    assertEquals(
      (await read()).people.find((p) => p.id === a.id)?.claimHash,
      undefined,
    );
  },
});

Deno.test({
  name: "share users may edit and delete only bills created by their device",
  sanitizeResources: false,
  fn: async () => {
    const { id } = await createGroup("Trip", ["Ina", "Ben"]);
    const read = async () => (await getGroup(id))!;
    const [a, b] = (await read()).people;
    const actorA = { deviceHash: "a".repeat(32) };
    const actorB = { deviceHash: "b".repeat(32) };
    const fields = {
      description: "Dinner",
      amount: "20",
      paidBy: a.id,
      sharedBy: `${a.id},${b.id}`,
    };
    const add = await runAction(
      "share",
      await read(),
      form({ ...fields, action: "add-expense" }),
      actorA,
    );
    assertEquals(add.status, "ok");
    const bill = (await read()).expenses[0];
    assertEquals(bill.createdByHash, actorA.deviceHash);
    const edit = {
      ...fields,
      action: "edit-expense",
      expenseId: bill.id,
      amount: "30",
    };
    assertEquals(await runAction("share", await read(), form(edit), actorA), {
      status: "ok",
      just: `bill:${bill.id}`,
    });
    assertEquals((await read()).expenses[0].createdByHash, actorA.deviceHash);
    assertEquals(await runAction("share", await read(), form(edit), actorB), {
      status: "forbidden",
    });
    assertEquals(
      await runAction(
        "share",
        await read(),
        form({ action: "remove-expense", expenseId: bill.id }),
        actorB,
      ),
      { status: "forbidden" },
    );
    assertEquals(
      await runAction(
        "share",
        await read(),
        form({ action: "remove-expense", expenseId: bill.id }),
        actorA,
      ),
      { status: "ok" },
    );

    const legacy = await addExpense(id, {
      description: "Legacy",
      amountFils: 1000,
      paidBy: a.id,
      sharedBy: [a.id],
    });
    const legacyEdit = {
      ...fields,
      action: "edit-expense",
      expenseId: legacy ?? "",
      amount: "25",
    };
    assertEquals(
      await runAction("share", await read(), form(legacyEdit), actorA),
      { status: "forbidden" },
    );
    assertEquals(
      (await runAction("owner", await read(), form(legacyEdit))).status,
      "ok",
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
