import { define } from "../../../utils.ts";
import {
  getCustomAvatar,
  getGroup,
  getGroupByShareToken,
} from "../../../lib/db.ts";

/** Serves an uploaded profile photo stored separately from the group KV value. */
export const handler = define.handlers({
  async GET(ctx) {
    const key = ctx.params.id;
    const personId = new URL(ctx.req.url).searchParams.get("person") ?? "";
    const group = await getGroup(key) ?? await getGroupByShareToken(key);
    if (!group) return new Response("Not found", { status: 404 });

    const photo = await getCustomAvatar(group.id, personId);
    if (!photo) return new Response("Not found", { status: 404 });

    return new Response(new Uint8Array(photo.bytes), {
      headers: {
        "Content-Type": photo.mime,
        "Cache-Control": "public, max-age=86400",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  },
});
