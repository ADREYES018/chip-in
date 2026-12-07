import type { Group } from "../../../lib/types.ts";
import BillPage from "../../../components/BillPage.tsx";
import type { Rejection } from "./submit.ts";

export default function Rejected(
  { group, basePath, rejection }: {
    group: Group;
    basePath: string;
    rejection: Rejection;
  },
) {
  const { bill, error, back } = rejection;
  if (bill) {
    return (
      <BillPage
        group={group}
        basePath={basePath}
        initial={bill.fields}
        expenseId={bill.expenseId}
        error={error}
      />
    );
  }
  return (
    <main class="mx-auto w-full max-w-[480px] px-5 pt-16">
      <div class="card p-6 text-center">
        <h1 class="text-[24px]">Not saved</h1>
        <p role="alert" class="mt-2 text-[17px] text-muted">{error}</p>
        <a
          href={`${basePath}?tab=${back}`}
          class="btn btn-primary mt-6 w-full"
        >
          Back to the group
        </a>
      </div>
    </main>
  );
}
