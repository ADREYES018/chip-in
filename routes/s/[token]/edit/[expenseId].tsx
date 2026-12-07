import { HttpError, page } from "fresh";
import { define } from "../../../../utils.ts";
import { getGroupByShareToken } from "../../../../lib/db.ts";
import { canEditExpense, resolveActor } from "../../../../lib/claim.ts";
import BillPage from "../../../../components/BillPage.tsx";
import { fieldsFromExpense } from "../../../../components/billFields.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);
    const expense = group.expenses.find((e) => e.id === ctx.params.expenseId);
    if (!expense) {
      return new Response(null, {
        status: 303,
        headers: { Location: `/s/${group.shareToken}` },
      });
    }
    const { actor } = await resolveActor(ctx.req, group.id);
    if (!canEditExpense("share", expense, actor)) throw new HttpError(403);
    ctx.state.title = "Edit bill";
    return page({ group, expense });
  },
});

export default define.page<typeof handler>(function EditShareBill({ data }) {
  const { group, expense } = data;
  return (
    <BillPage
      group={group}
      basePath={`/s/${group.shareToken}`}
      expenseId={expense.id}
      initial={fieldsFromExpense(expense, group.people.map((p) => p.id))}
      isShareEdit
    />
  );
});
