import { HttpError, page } from "fresh";
import { define } from "../../utils.ts";
import { getGroup } from "../../lib/db.ts";
import { applyAction } from "../../lib/actions.ts";
import { formatAed } from "../../lib/money.ts";
import TabBar, { type Tab } from "../../components/TabBar.tsx";
import Logo from "../../components/Logo.tsx";
import RememberGroup from "../../islands/RememberGroup.tsx";
import BillsPanel from "../../components/BillsPanel.tsx";
import Receipts from "../../components/Receipts.tsx";

const TABS: Tab[] = ["balances", "receipts", "people"];

function readTab(url: string): Tab {
  const raw = new URL(url).searchParams.get("tab");
  return TABS.includes(raw as Tab) ? raw as Tab : "balances";
}

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    ctx.state.title = group.name;
    const url = new URL(ctx.req.url);
    return page({
      group,
      tab: readTab(ctx.req.url),
      origin: url.origin,
      personId: url.searchParams.get("person"),
      editId: url.searchParams.get("edit"),
    });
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
  const { group, tab, origin, personId, editId } = data;
  const total = group.expenses.reduce((sum, e) => sum + e.amountFils, 0);
  const base = `/g/${group.id}`;

  return (
    <div class="has-tabbar">
      <main class="mx-auto w-full max-w-[480px] px-5 py-8">
        <header class="mb-6">
          <div class="flex items-center justify-between gap-2">
            <a href="/" class="flex min-h-[44px] min-w-[44px] items-center">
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
          <a href={`${base}/share`} class="btn btn-secondary mt-4 w-full">
            Share this group
          </a>
        </header>

        {tab === "balances" && (
          <BillsPanel
            group={group}
            basePath={base}
            lookupKey={group.id}
            owner
          />
        )}

        {tab === "receipts" && (
          <Receipts
            group={group}
            basePath={base}
            origin={origin}
            personId={personId}
          />
        )}

        {tab === "people" && (
          <section>
            <h2 class="mb-3 text-[19px]">People</h2>
            <form method="post" class="card mb-3 flex flex-col gap-3 p-4">
              <input type="hidden" name="action" value="add-people" />
              <div>
                <label class="label" for="names">Add people</label>
                <textarea
                  id="names"
                  name="names"
                  class="input"
                  rows={2}
                  placeholder="Ana, Ben, Carlo"
                  required
                  autoComplete="off"
                />
                <p class="mt-1 text-[13px] text-muted">
                  Separate names with commas or new lines.
                </p>
              </div>
              <button type="submit" class="btn btn-primary">Add</button>
            </form>

            <div class="flex flex-col gap-2">
              {group.people.map((p) =>
                p.id !== editId
                  ? (
                    <a
                      key={p.id}
                      href={`${base}?tab=people&edit=${p.id}`}
                      class="card flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <span class="min-w-0">
                        <span class="block truncate text-[17px] font-bold">
                          {p.name}
                        </span>
                        <span class="block text-[13px] text-muted">
                          {p.iban ? "IBAN saved" : "No IBAN"}
                        </span>
                      </span>
                      <span class="text-[13px] font-extrabold uppercase text-accent">
                        Edit
                      </span>
                    </a>
                  )
                  : (
                    <div key={p.id} class="card !border-accent p-4">
                      <form method="post" class="flex flex-col gap-3">
                        <input
                          type="hidden"
                          name="action"
                          value="edit-person"
                        />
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
                      <a
                        href={`${base}?tab=people`}
                        class="btn btn-secondary mt-2 w-full"
                      >
                        Cancel
                      </a>
                    </div>
                  )
              )}
            </div>
          </section>
        )}
      </main>

      <TabBar active={tab} basePath={base} tabs={TABS} />
      <RememberGroup id={group.id} name={group.name} />
    </div>
  );
});
