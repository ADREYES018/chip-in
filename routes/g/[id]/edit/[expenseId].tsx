import { HttpError, page } from "fresh";
import { define } from "../../../../utils.ts";
import { getGroup } from "../../../../lib/db.ts";
import BillPage from "../../../../components/BillPage.tsx";
import { fieldsFromExpense } from "../../../../components/billFields.ts";

// Owner only: there is no /s/ version of this page, and the share POST handler
// refuses edit-expense.
export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    const expense = group.expenses.find((e) => e.id === ctx.params.expenseId);
    // Not a 404: that page forgets the group, and only the bill is gone.
    if (!expense) {
      return new Response(null, {
        status: 303,
        headers: { Location: `/g/${group.id}` },
      });
    }
    ctx.state.title = "Edit bill";
    return page({ group, expense });
  },
});

export default define.page<typeof handler>(function EditBill({ data }) {
  const { group, expense } = data;
  return (
    <BillPage
      group={group}
      basePath={`/g/${group.id}`}
      expenseId={expense.id}
      initial={fieldsFromExpense(expense, group.people.map((p) => p.id))}
    />
  );
});
