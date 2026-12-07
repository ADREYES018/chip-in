import { type Actor, canEditExpense } from "../lib/claim.ts";
import type { Expense, Person, Surface } from "../lib/types.ts";
import { formatAed } from "../lib/money.ts";
import { breakdown } from "../lib/split.ts";
import type { Category } from "../lib/categories.ts";
import Avatar from "./Avatar.tsx";
import AvatarStack from "./AvatarStack.tsx";
import CategoryIcon from "./CategoryIcon.tsx";
import { initials } from "./initials.ts";

const TINT: Record<Category, string> = {
  food: "bg-tile-1",
  coffee: "bg-tile-1",
  drinks: "bg-tile-3",
  tickets: "bg-tile-3",
  ride: "bg-tile-4",
  stay: "bg-tile-4",
  groceries: "bg-tile-2",
  other: "bg-tile-2",
};

export default function ExpenseList(
  {
    expenses,
    people,
    editBase,
    surface = "owner",
    actor = { deviceHash: null },
    actorPersonId = null,
    justBill,
  }: {
    expenses: Expense[];
    people: Person[];
    /** Null on the share link when editing is disabled. */
    editBase: string | null;
    surface?: Surface;
    actor?: Actor;
    actorPersonId?: string | null;
    justBill?: string;
  },
) {
  const personOf = (id: string) => people.find((p) => p.id === id);
  const nameOf = (id: string) => personOf(id)?.name ?? "someone";
  const short = initials(people);

  if (expenses.length === 0) {
    return (
      <div class="card p-6 text-center">
        <p class="text-[15px] text-muted">
          No bills yet. Tap + to add the first one.
        </p>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3">
      {expenses.slice().reverse().map((e) => {
        const shares = breakdown(e, people.map((p) => p.id));
        const editable = editBase !== null &&
          canEditExpense(surface, e, actor);
        const myShare = actorPersonId
          ? shares.find((s) => s.personId === actorPersonId)
          : undefined;

        return (
          <details
            key={e.id}
            id={`bill-${e.id}`}
            class={`details-card card scroll-mt-[40vh] ${
              e.id === justBill ? "anim-slide-in border-green" : ""
            }`}
          >
            <summary class="details-summary">
              <div class="flex items-start gap-3">
                <span
                  class={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    TINT[e.category ?? "other"] ?? "bg-tile-2"
                  }`}
                >
                  <CategoryIcon category={e.category} label={e.category} />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <p class="min-w-0 break-words text-[17px] font-extrabold leading-snug">
                      {e.description}
                    </p>
                    <p class="mono shrink-0 text-[17px] font-extrabold">
                      {formatAed(e.amountFils)}
                    </p>
                  </div>
                  <p class="mt-0.5 mb-2 text-[13px] text-muted">
                    {nameOf(e.paidBy)} paid · split {shares.length}{" "}
                    {shares.length === 1 ? "way" : "ways"}
                  </p>
                  {(actorPersonId || (surface === "share" && editable))
                    ? (
                      <div class="mb-2 flex flex-wrap items-center gap-2 text-[12px]">
                        {actorPersonId
                          ? myShare
                            ? (
                              <span class="mono font-extrabold text-accent">
                                Your share: AED {formatAed(myShare.totalFils)}
                              </span>
                            )
                            : (
                              <span class="font-bold text-muted">
                                Not in this bill
                              </span>
                            )
                          : null}
                        {surface === "share" && editable
                          ? (
                            <span class="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-extrabold text-positive">
                              Your bill
                            </span>
                          )
                          : null}
                      </div>
                    )
                    : null}
                  <AvatarStack
                    people={shares.flatMap((s) => personOf(s.personId) ?? [])}
                    max={6}
                  />
                </div>
              </div>
            </summary>

            <div class="details-body">
              <div class="flex flex-col gap-2">
                {shares.map((s) => (
                  <div
                    key={s.personId}
                    class="flex items-center gap-3 text-[15px]"
                  >
                    <Avatar
                      id={s.personId}
                      name={nameOf(s.personId)}
                      avatar={personOf(s.personId)?.avatar}
                      label={short[s.personId]}
                      size={32}
                      decorative
                    />
                    <span class="min-w-0 flex-1 truncate font-bold">
                      {nameOf(s.personId)}
                      {s.personId === e.paidBy
                        ? <span class="ml-2 text-[12px] text-muted">paid</span>
                        : null}
                    </span>
                    <span class="mono font-bold">{formatAed(s.totalFils)}</span>
                  </div>
                ))}
              </div>

              {editable
                ? (
                  <a
                    href={`${editBase}/${e.id}`}
                    class="btn btn-secondary mt-3 w-full"
                  >
                    Edit bill
                  </a>
                )
                : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
