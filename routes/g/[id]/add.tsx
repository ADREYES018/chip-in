import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroup } from "../../../lib/db.ts";
import { claimedPerson, resolveActor } from "../../../lib/claim.ts";
import BillPage from "../../../components/BillPage.tsx";
import RememberGroup from "../../../islands/RememberGroup.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    const { actor } = await resolveActor(ctx.req, group.id);
    const me = claimedPerson(group, actor);
    ctx.state.title = "Add bill";
    return page({ group, defaultPaidBy: me?.id });
  },
});

export default define.page<typeof handler>(function AddBill({ data }) {
  const { id, name } = data.group;
  return (
    <>
      <BillPage
        group={data.group}
        basePath={`/g/${id}`}
        defaultPaidBy={data.defaultPaidBy}
      />
      <RememberGroup id={id} name={name} />
    </>
  );
});
