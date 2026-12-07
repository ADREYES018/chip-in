import { assertEquals } from "@std/assert";
import { HttpError } from "fresh";

// Keep the route and action tests isolated from the local development KV.
const originalOpenKv = Object.getOwnPropertyDescriptor(Deno, "openKv")!;
const openKv = Deno.openKv;
Object.defineProperty(Deno, "openKv", {
  configurable: true,
  value: () => openKv(":memory:"),
});

const { createGroup, getGroup, addExpense, claimPerson } = await import(
  "../lib/db.ts"
);
const { hashDevice, DEVICE_COOKIE } = await import("../lib/claim.ts");
const { runAction } = await import("../lib/actions.ts");
const { handler: shareEditHandler } = await import(
  "../routes/s/[token]/edit/[expenseId].tsx"
);
const { handler: groupAddHandler } = await import("../routes/g/[id]/add.tsx");
const { handler: shareAddHandler } = await import(
  "../routes/s/[token]/add.tsx"
);
Object.defineProperty(Deno, "openKv", originalOpenKv);

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function context(
  params: Record<string, string>,
  cookie?: string,
) {
  return {
    params,
    req: new Request("http://localhost/", {
      headers: cookie ? { cookie } : {},
    }),
    state: { title: "" },
  };
}

function get(handler: { GET: (ctx: never) => unknown }, ctx: unknown) {
  return handler.GET(ctx as never);
}

async function statusOfError(fn: () => unknown): Promise<number | undefined> {
  try {
    await fn();
  } catch (error) {
    return error instanceof HttpError ? error.status : undefined;
  }
  return undefined;
}

Deno.test({
  name: "share own bill route requires the creating device",
  sanitizeResources: false,
  fn: async () => {
    const group = await createGroup("Trip", ["Ina", "Ben"]);
    const [ina, ben] = group.people;
    const secretA = "a".repeat(32);
    const secretB = "b".repeat(32);
    const hashA = await hashDevice(group.id, secretA);
    const expenseId = await addExpense(group.id, {
      description: "Dinner",
      amountFils: 2500,
      paidBy: ina.id,
      sharedBy: [ina.id, ben.id],
    }, hashA);
    const legacyId = await addExpense(group.id, {
      description: "Old bill",
      amountFils: 1000,
      paidBy: ina.id,
      sharedBy: [ina.id],
    });

    assertEquals(
      await statusOfError(() =>
        get(shareEditHandler, context({ token: "missing", expenseId: "x" }))
      ),
      404,
    );

    const missing = await get(
      shareEditHandler,
      context({ token: group.shareToken, expenseId: "missing" }),
    ) as Response;
    assertEquals(missing.status, 303);
    assertEquals(missing.headers.get("location"), `/s/${group.shareToken}`);

    for (
      const [cookie, id] of [
        [undefined, expenseId!],
        [`${DEVICE_COOKIE}=${secretB}`, expenseId!],
        [`${DEVICE_COOKIE}=${secretA}`, legacyId!],
      ] as const
    ) {
      assertEquals(
        await statusOfError(() =>
          get(
            shareEditHandler,
            context({ token: group.shareToken, expenseId: id }, cookie),
          )
        ),
        403,
      );
    }

    const authorized = await get(
      shareEditHandler,
      context(
        { token: group.shareToken, expenseId: expenseId! },
        `${DEVICE_COOKIE}=${secretA}`,
      ),
    ) as { data: { expense: { id: string } } };
    assertEquals(authorized.data.expense.id, expenseId);
  },
});

Deno.test({
  name: "share visitors can edit and delete only their own bills",
  sanitizeResources: false,
  fn: async () => {
    const group = await createGroup("Trip", ["Ina", "Ben"]);
    const [ina, ben] = group.people;
    const actorA = { deviceHash: "a".repeat(32) };
    const actorB = { deviceHash: "b".repeat(32) };
    const billFields = {
      description: "Dinner",
      amount: "20",
      paidBy: ina.id,
      sharedBy: `${ina.id},${ben.id}`,
    };
    const addOwnBill = async () =>
      runAction(
        "share",
        await awaitGroup(),
        form({ ...billFields, action: "add-expense" }),
        actorA,
      );
    async function awaitGroup() {
      return (await getGroup(group.id))!;
    }

    assertEquals((await addOwnBill()).status, "ok");
    let stored = (await getGroup(group.id))!.expenses[0];
    assertEquals(stored.createdByHash, actorA.deviceHash);

    const edit = {
      ...billFields,
      action: "edit-expense",
      expenseId: stored.id,
      amount: "35",
    };
    assertEquals(
      await runAction("share", (await getGroup(group.id))!, form(edit), actorA),
      {
        status: "ok",
        just: `bill:${stored.id}`,
      },
    );
    stored = (await getGroup(group.id))!.expenses[0];
    assertEquals(stored.amountFils, 3500);
    assertEquals(stored.createdByHash, actorA.deviceHash);
    assertEquals(
      await runAction("share", (await getGroup(group.id))!, form(edit), actorB),
      {
        status: "forbidden",
      },
    );
    const remove = { action: "remove-expense", expenseId: stored.id };
    assertEquals(
      await runAction(
        "share",
        (await getGroup(group.id))!,
        form(remove),
        actorB,
      ),
      {
        status: "forbidden",
      },
    );

    // The owner may edit and delete bills regardless of their creator.
    assertEquals(
      await runAction("owner", (await getGroup(group.id))!, form(edit)),
      {
        status: "ok",
        just: `bill:${stored.id}`,
      },
    );
    assertEquals(
      await runAction("owner", (await getGroup(group.id))!, form(remove)),
      {
        status: "ok",
      },
    );
    assertEquals((await getGroup(group.id))!.expenses.length, 0);

    // Device A can delete its own bill. A legacy bill remains owner-manageable.
    assertEquals((await addOwnBill()).status, "ok");
    const own = (await getGroup(group.id))!.expenses[0];
    assertEquals(
      await runAction(
        "share",
        (await getGroup(group.id))!,
        form({
          action: "remove-expense",
          expenseId: own.id,
        }),
        actorA,
      ),
      { status: "ok" },
    );
    const legacyId = await addExpense(group.id, {
      description: "Legacy",
      amountFils: 1000,
      paidBy: ina.id,
      sharedBy: [ina.id],
    });
    const legacyEdit = {
      ...billFields,
      action: "edit-expense",
      expenseId: legacyId!,
      amount: "15",
    };
    assertEquals(
      (await runAction("owner", (await getGroup(group.id))!, form(legacyEdit)))
        .status,
      "ok",
    );
    assertEquals(
      await runAction(
        "owner",
        (await getGroup(group.id))!,
        form({
          action: "remove-expense",
          expenseId: legacyId!,
        }),
      ),
      { status: "ok" },
    );
    assertEquals((await getGroup(group.id))!.expenses, []);
  },
});

Deno.test({
  name: "add bill routes default paidBy to the claimed person",
  sanitizeResources: false,
  fn: async () => {
    const group = await createGroup("Trip", ["Ina", "Ben"]);
    const [ina] = group.people;
    const secret = "c".repeat(32);
    await claimPerson(group.id, ina.id, await hashDevice(group.id, secret));
    const cookie = `${DEVICE_COOKIE}=${secret}`;
    const unclaimed = context(
      { id: group.id },
      `${DEVICE_COOKIE}=${"d".repeat(32)}`,
    );
    const claimed = context({ id: group.id }, cookie);
    const shareUnclaimed = context(
      { token: group.shareToken },
      `${DEVICE_COOKIE}=${"d".repeat(32)}`,
    );
    const shareClaimed = context({ token: group.shareToken }, cookie);

    assertEquals(
      (await get(groupAddHandler, unclaimed) as {
        data: { defaultPaidBy?: string };
      }).data.defaultPaidBy,
      undefined,
    );
    assertEquals(
      (await get(groupAddHandler, claimed) as {
        data: { defaultPaidBy?: string };
      }).data.defaultPaidBy,
      ina.id,
    );
    assertEquals(
      (await get(shareAddHandler, shareUnclaimed) as {
        data: { defaultPaidBy?: string };
      }).data.defaultPaidBy,
      undefined,
    );
    assertEquals(
      (await get(shareAddHandler, shareClaimed) as {
        data: { defaultPaidBy?: string };
      }).data.defaultPaidBy,
      ina.id,
    );
  },
});
