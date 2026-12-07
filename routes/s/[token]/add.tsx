import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroupByShareToken } from "../../../lib/db.ts";
import BillPage from "../../../components/BillPage.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);
    ctx.state.title = "Add bill";
    return page({ group });
  },
});

export default define.page<typeof handler>(function AddBill({ data }) {
  return (
    <BillPage group={data.group} basePath={`/s/${data.group.shareToken}`} />
  );
});
