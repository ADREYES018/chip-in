import { define } from "../../../utils.ts";
import { getGroup, getGroupByShareToken } from "../../../lib/db.ts";
import { formatIban } from "../../../lib/iban.ts";

/**
 * Serves one full IBAN, on demand.
 *
 * The number deliberately does not travel with the page: putting it in island
 * props would serialize it into the initial HTML, which is exactly what the
 * masking is meant to prevent. The `id` here is either a group id or a share
 * token, so this is no easier to reach than the page that links to it.
 */
export const handler = define.handlers({
  async GET(ctx) {
    const key = ctx.params.id;
    const personId = new URL(ctx.req.url).searchParams.get("person") ?? "";

    const group = await getGroup(key) ?? await getGroupByShareToken(key);
    if (!group) return new Response("Not found", { status: 404 });

    const person = group.people.find((p) => p.id === personId);
    if (!person?.iban) return new Response("Not found", { status: 404 });

    return new Response(JSON.stringify({ iban: formatIban(person.iban) }), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  },
});
