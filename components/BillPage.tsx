import type { Group } from "../lib/types.ts";
import type { ExpenseFields } from "../lib/split.ts";
import BillForm from "../islands/BillForm.tsx";

/**
 * The add and edit screens. The form posts to the group page, so permissions
 * and the redirect back are handled in one place.
 */
export default function BillPage(
  { group, basePath, initial, expenseId }: {
    group: Group;
    basePath: string;
    initial?: ExpenseFields;
    expenseId?: string;
  },
) {
  return (
    <main class="mx-auto w-full max-w-[480px] px-5 pt-4">
      <a href={basePath} class="back-link">← Back</a>
      <h1 class="mt-1 mb-5 text-[28px] leading-tight">
        {expenseId ? "Edit bill" : "Add bill"}
      </h1>

      {group.people.length === 0
        ? (
          <p class="card p-4 text-[15px] text-muted">
            Nobody has been added yet. Add people to the group first.
          </p>
        )
        : (
          <BillForm
            // Island props end up in the page HTML: id and name only.
            people={group.people.map(({ id, name }) => ({ id, name }))}
            postTo={basePath}
            initial={initial}
            expenseId={expenseId}
          />
        )}

      {expenseId
        ? (
          <form method="post" action={basePath} class="pt-4 pb-8 text-center">
            <input type="hidden" name="action" value="remove-expense" />
            <input type="hidden" name="expenseId" value={expenseId} />
            <button type="submit" class="btn btn-ghost">Delete bill</button>
          </form>
        )
        : null}
    </main>
  );
}
