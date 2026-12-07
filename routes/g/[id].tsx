import { HttpError, page } from "fresh";
import { define } from "../../utils.ts";
import { getGroup } from "../../lib/db.ts";
import { claimedPerson, resolveActor } from "../../lib/claim.ts";
import { setRequestViewer } from "../../lib/viewer.ts";
import RememberGroup from "../../islands/RememberGroup.tsx";
import GroupScreen, { readView } from "./(_shared)/GroupScreen.tsx";
import Rejected from "./(_shared)/Rejected.tsx";
import { type Rejection, submit } from "./(_shared)/submit.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    const { actor } = await resolveActor(ctx.req, group.id);
    const me = claimedPerson(group, actor);
    setRequestViewer({
      surface: "owner",
      actor,
      personId: me?.id ?? null,
      lookupKey: group.id,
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
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);

    const form = await ctx.req.formData();
    const result = await submit(
      "owner",
      group,
      form,
      `/g/${group.id}`,
      ctx.req,
    );

    // POST-redirect-GET, only when something was accepted.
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

export default define.page<typeof handler>(function GroupPage({ data }) {
  const { group, view, rejection } = data;
  const meId = "meId" in data ? data.meId : null;
  if (rejection) {
    return (
      <Rejected
        group={group}
        basePath={`/g/${group.id}`}
        rejection={rejection}
      />
    );
  }
  return (
    <>
      <GroupScreen group={group} view={view} owner />
      <RememberGroup id={group.id} name={group.name} meId={meId} />
    </>
  );
});
