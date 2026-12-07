import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroup } from "../../../lib/db.ts";
import BillPage from "../../../components/BillPage.tsx";
import RememberGroup from "../../../islands/RememberGroup.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    ctx.state.title = "Add bill";
    return page({ group });
  },
});

export default define.page<typeof handler>(function AddBill({ data }) {
  const { id, name } = data.group;
  return (
    <>
      <BillPage group={data.group} basePath={`/g/${id}`} />
      <RememberGroup id={id} name={name} />
    </>
  );
});
