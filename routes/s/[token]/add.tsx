import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroupByShareToken } from "../../../lib/db.ts";
import { claimedPerson, resolveActor } from "../../../lib/claim.ts";
import BillPage from "../../../components/BillPage.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);
    const { actor } = await resolveActor(ctx.req, group.id);
    const me = claimedPerson(group, actor);
    ctx.state.title = "Add bill";
    return page({ group, defaultPaidBy: me?.id });
  },
});

export default define.page<typeof handler>(function AddBill({ data }) {
  return (
    <BillPage
      group={data.group}
      basePath={`/s/${data.group.shareToken}`}
      defaultPaidBy={data.defaultPaidBy}
    />
  );
});
