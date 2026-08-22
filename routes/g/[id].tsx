import { HttpError, page } from "fresh";
import { define } from "../../utils.ts";
import { getGroup } from "../../lib/db.ts";
import { applyAction } from "../../lib/actions.ts";
import { formatAed } from "../../lib/money.ts";
import Balances from "../../components/Balances.tsx";
import ExpenseList from "../../components/ExpenseList.tsx";
import TabBar, { type Tab } from "../../components/TabBar.tsx";
import Logo from "../../components/Logo.tsx";
import ExpenseForm from "../../islands/ExpenseForm.tsx";
import RememberGroup from "../../islands/RememberGroup.tsx";
import SettledList from "../../components/SettledList.tsx";

const TABS: Tab[] = ["balances", "expenses", "people"];

function readTab(url: string): Tab {
  const raw = new URL(url).searchParams.get("tab");
  return TABS.includes(raw as Tab) ? raw as Tab : "balances";
}

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    ctx.state.title = group.name;
    return page({ group, tab: readTab(ctx.req.url) });
  },

  async POST(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);

    const form = await ctx.req.formData();
    await applyAction("owner", group, form);

    // POST-redirect-GET, returning to whichever tab the form was submitted from.
    const tab = readTab(ctx.req.url);
    return new Response(null, {
      status: 303,
      headers: { Location: `/g/${group.id}?tab=${tab}` },
    });
  },
});

export default define.page<typeof handler>(function GroupPage({ data }) {
  const { group, tab } = data;
  const total = group.expenses.reduce((sum, e) => sum + e.amountFils, 0);
  const base = `/g/${group.id}`;

  return (
    <div class="has-tabbar">
      <main class="mx-auto w-full max-w-[480px] px-5 py-8">
        <header class="mb-6">
          <div class="flex items-center justify-between gap-2">
            <a href="/" class="flex items-center">
              <Logo height={26} />
            </a>
            <a
              href="/"
              class="btn btn-secondary !px-3 !py-2 !text-[11px]"
            >
              All groups
            </a>
          </div>
          <h1 class="mt-2 text-[32px] leading-tight">{group.name}</h1>
          <p class="mono mt-1 text-[13px] font-bold text-muted">
            AED {formatAed(total)} total
          </p>
          <a href={`${base}/share`} class="btn btn-primary mt-4 w-full">
            Share this group
          </a>
        </header>

        {tab === "balances" && (
          <section>
            <h2 class="mb-3 text-[19px]">Who owes who</h2>
            <Balances group={group} lookupKey={group.id} canSettle />
            <SettledList group={group} canUndo />
          </section>
        )}

        {tab === "expenses" && (
          <section>
            <h2 class="mb-3 text-[19px]">Expenses</h2>
            <ExpenseList
              expenses={group.expenses}
              people={group.people}
              canDelete
            />
            {group.people.length === 0
              ? (
                <p class="card mt-3 p-4 text-[15px] text-muted">
                  Add someone on the People tab first.
                </p>
              )
              : (
                <details class="card mt-3 p-4">
                  <summary class="cursor-pointer text-[15px] font-extrabold text-accent">
                    Add an expense
                  </summary>
                  <div class="mt-4">
                    <ExpenseForm
                      people={group.people.map((p) => ({
                        id: p.id,
                        name: p.name,
                      }))}
                    />
                  </div>
                </details>
              )}
          </section>
        )}

        {tab === "people" && (
          <section>
            <h2 class="mb-3 text-[19px]">People</h2>
            <div class="mb-3 flex flex-col gap-2">
              {group.people.map((p) => (
                <details key={p.id} class="details-card">
                  <summary class="details-summary">
                    <div class="min-w-0">
                      <p class="truncate text-[17px] font-bold">{p.name}</p>
                      <p class="text-[13px] text-muted">
                        {p.iban ? "IBAN saved" : "No IBAN"}
                      </p>
                    </div>
                  </summary>
                  <div class="details-body">
                    <form method="post" class="flex flex-col gap-3">
                      <input type="hidden" name="action" value="edit-person" />
                      <input type="hidden" name="personId" value={p.id} />
                      <div>
                        <label class="label" for={`name-${p.id}`}>Name</label>
                        <input
                          id={`name-${p.id}`}
                          name="personName"
                          class="input"
                          value={p.name}
                          maxLength={40}
                          required
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <label class="label" for={`iban-${p.id}`}>IBAN</label>
                        <input
                          id={`iban-${p.id}`}
                          name="iban"
                          class="input mono !text-[15px]"
                          value={p.iban ?? ""}
                          placeholder="AE07 0331 2345 6789 0123 456"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <label class="label" for={`acct-${p.id}`}>
                          Account name
                        </label>
                        <input
                          id={`acct-${p.id}`}
                          name="accountName"
                          class="input"
                          value={p.accountName ?? ""}
                          placeholder="Juan dela Cruz"
                          maxLength={60}
                          autoComplete="off"
                        />
                      </div>
                      <button type="submit" class="btn btn-primary">
                        Save
                      </button>
                    </form>
                    <form method="post" class="mt-2">
                      <input
                        type="hidden"
                        name="action"
                        value="remove-person"
                      />
                      <input type="hidden" name="personId" value={p.id} />
                      <button type="submit" class="btn btn-ghost">
                        Remove from group
                      </button>
                    </form>
                  </div>
                </details>
              ))}
            </div>

            <details class="card p-4">
              <summary class="cursor-pointer text-[15px] font-extrabold text-accent">
                Add a person
              </summary>
              <form method="post" class="mt-4 flex flex-col gap-3">
                <input type="hidden" name="action" value="add-person" />
                <div>
                  <label class="label" for="personName">Name</label>
                  <input
                    id="personName"
                    name="personName"
                    class="input"
                    placeholder="Juan dela Cruz"
                    maxLength={40}
                    required
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label class="label" for="iban">IBAN (optional)</label>
                  <input
                    id="iban"
                    name="iban"
                    class="input mono !text-[15px]"
                    placeholder="AE07 0331 2345 6789 0123 456"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label class="label" for="accountName">
                    Account name (optional)
                  </label>
                  <input
                    id="accountName"
                    name="accountName"
                    class="input"
                    placeholder="Juan dela Cruz"
                    maxLength={60}
                    autoComplete="off"
                  />
                </div>
                <button type="submit" class="btn btn-secondary">
                  Add person
                </button>
              </form>
            </details>
          </section>
        )}
      </main>

      <TabBar active={tab} basePath={base} tabs={TABS} />
      <RememberGroup id={group.id} name={group.name} />
    </div>
  );
});
