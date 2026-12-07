import { define } from "../../utils.ts";
import { getGroup } from "../../lib/db.ts";
import { computeBalances, settle } from "../../lib/settle.ts";
import type { PersonRef } from "../../lib/types.ts";

/** What the home page may know about a group. No IBAN, no share token. */
export interface GroupSummary {
  id: string;
  name: string;
  totalFils: number;
  openTransfers: number;
  settledFils: number;
  outstandingFils: number;
  people: PersonRef[];
  /** Positive: owed to me. Negative: I owe. Absent when `me` is not set. */
  mineFils?: number;
}

const MAX_GROUPS = 30;

async function summarise(
  id: string,
  me: unknown,
): Promise<GroupSummary | null> {
  const group = /^[0-9a-f]{32}$/.test(id) ? await getGroup(id) : null;
  if (!group) return null;

  const balances = computeBalances(
    group.people.map((p) => p.id),
    group.expenses,
    group.settlements,
  );
  const transfers = settle(balances);
  const sum = (list: { amountFils: number }[]) =>
    list.reduce((total, x) => total + x.amountFils, 0);
  const mine = balances.find((b) => b.personId === me);

  // Built field by field on purpose: never spread a Group or a Person here.
  return {
    id,
    name: group.name,
    totalFils: sum(group.expenses),
    openTransfers: transfers.length,
    settledFils: sum(group.settlements),
    outstandingFils: sum(transfers),
    people: group.people.map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.avatar ? { avatar: p.avatar } : {}),
    })),
    ...(mine ? { mineFils: mine.netFils } : {}),
  };
}

/** POST so that group ids, which are credentials, stay out of URLs and logs. */
export const handler = define.handlers({
  async POST(ctx) {
    const body = await ctx.req.json().catch(() => null);
    if (!Array.isArray(body?.groups)) {
      return new Response("Bad request", { status: 400 });
    }

    const wanted = new Map<string, unknown>();
    for (const entry of body.groups) {
      if (typeof entry?.id === "string") wanted.set(entry.id, entry.me);
    }
    const asked = [...wanted].slice(0, MAX_GROUPS);
    const found = await Promise.all(asked.map(([id, me]) => summarise(id, me)));

    return Response.json(
      {
        groups: found.filter((g) => g !== null),
        missing: asked.filter((_, i) => found[i] === null).map(([id]) => id),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  },
});
