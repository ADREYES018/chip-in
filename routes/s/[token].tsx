import { HttpError, page } from "fresh";
import { define } from "../../utils.ts";
import { getGroupByShareToken } from "../../lib/db.ts";
import { claimedPerson, resolveActor } from "../../lib/claim.ts";
import { setRequestViewer } from "../../lib/viewer.ts";
import GroupScreen, { readView } from "../g/(_shared)/GroupScreen.tsx";
import Rejected from "../g/(_shared)/Rejected.tsx";
import { type Rejection, submit } from "../g/(_shared)/submit.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);
    const { actor } = await resolveActor(ctx.req, group.id);
    const me = claimedPerson(group, actor);
    setRequestViewer({
      surface: "share",
      actor,
      personId: me?.id ?? null,
      lookupKey: group.shareToken,
    });
    ctx.state.title = group.name;
    return page({
      group,
      view: readView(ctx.req.url),
      rejection: null as Rejection | null,
      meId: me?.id ?? null,
    });
  },

  async POST(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);

    const form = await ctx.req.formData();

    // Permission is decided from the surface this request arrived on, not from
    // what the page rendered: submit answers 403 for anything else.
    const result = await submit(
      "share",
      group,
      form,
      `/s/${group.shareToken}`,
      ctx.req,
    );

    if ("location" in result) {
      const headers = new Headers({ Location: result.location });
      if (result.setCookie) headers.set("Set-Cookie", result.setCookie);
      return new Response(null, { status: 303, headers });
    }
    ctx.state.title = "Not saved";
    return page(
      { group, view: readView(ctx.req.url), rejection: result },
      { status: result.status },
    );
  },
});

export default define.page<typeof handler>(function SharedView({ data }) {
  const { group, view, rejection } = data;
  return rejection
    ? (
      <Rejected
        group={group}
        basePath={`/s/${group.shareToken}`}
        rejection={rejection}
      />
    )
    : <GroupScreen group={group} view={view} owner={false} />;
});
