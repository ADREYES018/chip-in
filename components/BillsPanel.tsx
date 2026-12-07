import type { Group } from "../lib/types.ts";
import Balances from "./Balances.tsx";
import ExpenseList from "./ExpenseList.tsx";
import SettledList from "./SettledList.tsx";

/** The group's one main screen: who pays whom, then the bills. */
export default function BillsPanel(
  { group, basePath, lookupKey, owner }: {
    group: Group;
    basePath: string;
    lookupKey: string;
    owner: boolean;
  },
) {
  if (group.people.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[19px] font-extrabold">Add your people first</p>
        {owner
          ? (
            <a href={`${basePath}?tab=people`} class="btn btn-primary mt-4">
              Add people
            </a>
          )
          : (
            <p class="mt-1 text-[15px] text-muted">
              Nobody has been added yet.
            </p>
          )}
      </div>
    );
  }

  return (
    <section>
      <h2 class="mb-3 text-[19px]">Who owes who</h2>
      <Balances group={group} lookupKey={lookupKey} canSettle={owner} />
      <SettledList group={group} canUndo={owner} />

      <h2 class="mt-8 mb-3 text-[19px]">Bills</h2>
      <ExpenseList
        expenses={group.expenses}
        people={group.people}
        editBase={owner ? `${basePath}/edit` : null}
      />
      <div class="add-bar">
        <a href={`${basePath}/add`} class="btn btn-primary w-full">
          + Add bill
        </a>
      </div>
    </section>
  );
}
