import { define } from "../../utils.ts";

/**
 * Temporary diagnostic. Remove once the KV binding is confirmed.
 *
 * Answers one question: does a write survive past this isolate? A durable KV
 * returns a boots count that keeps climbing across redeploys and a firstSeen
 * that never moves. An ephemeral one resets both every time.
 */

// New value per isolate, so a repeated boots count means a reused isolate
// rather than a fresh one reading persisted state.
const bootId = crypto.randomUUID().slice(0, 8);

export const handler = define.handlers({
  async GET() {
    const kv = await Deno.openKv();

    const existing = await kv.get<{ boots: number; firstSeen: string }>([
      "debug",
      "kv",
    ]);

    const next = {
      boots: (existing.value?.boots ?? 0) + 1,
      firstSeen: existing.value?.firstSeen ?? new Date().toISOString(),
    };
    await kv.set(["debug", "kv"], next);

    const readBack = await kv.get<typeof next>(["debug", "kv"]);

    // How many real groups the store holds. Zero after groups were created is
    // the clearest sign the data is not landing anywhere durable.
    let groupCount = 0;
    for await (const _ of kv.list({ prefix: ["group"] })) groupCount++;

    return Response.json({
      bootId,
      boots: readBack.value?.boots ?? null,
      firstSeen: readBack.value?.firstSeen ?? null,
      groupCount,
      writeReadBackOk: readBack.value?.boots === next.boots,
      now: new Date().toISOString(),
    });
  },
});
