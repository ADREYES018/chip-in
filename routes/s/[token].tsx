import { HttpError, page } from "fresh";
import { define } from "../../utils.ts";
import { getGroupByShareToken } from "../../lib/db.ts";
import { applyAction } from "../../lib/actions.ts";
import { formatAed } from "../../lib/money.ts";
import TabBar, { type Tab } from "../../components/TabBar.tsx";
import Logo from "../../components/Logo.tsx";
import BillsPanel from "../../components/BillsPanel.tsx";
import Receipts from "../../components/Receipts.tsx";

// No People tab: managing people is owner-only.
const TABS: Tab[] = ["balances", "receipts"];

function readTab(url: string): Tab {
  const raw = new URL(url).searchParams.get("tab");
  return TABS.includes(raw as Tab) ? raw as Tab : "balances";
}

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);
    ctx.state.title = group.name;
    const url = new URL(ctx.req.url);
    return page({
      group,
      tab: readTab(ctx.req.url),
      origin: url.origin,
      personId: url.searchParams.get("person"),
    });
  },

  async POST(ctx) {
    const group = await getGroupByShareToken(ctx.params.token);
    if (!group) throw new HttpError(404);

    const form = await ctx.req.formData();

    // Permission is decided from the surface this request arrived on, not from
    // what the page rendered. A share visitor may add an expense and nothing
    // else; anything further is refused outright rather than quietly ignored.
    const permitted = await applyAction("share", group, form);
    if (!permitted) throw new HttpError(403);

    const tab = readTab(ctx.req.url);
    return new Response(null, {
      status: 303,
      headers: { Location: `/s/${group.shareToken}?tab=${tab}` },
    });
  },
});

export default define.page<typeof handler>(function SharedView({ data }) {
  const { group, tab, origin, personId } = data;
  const total = group.expenses.reduce((sum, e) => sum + e.amountFils, 0);
  const base = `/s/${group.shareToken}`;

  return (
    <div class="has-tabbar">
      <main class="mx-auto w-full max-w-[480px] px-5 py-8">
        <header class="mb-6">
          <Logo height={26} />
          <h1 class="mt-2 text-[32px] leading-tight">{group.name}</h1>
          <p class="mono mt-1 text-[13px] font-bold text-muted">
            AED {formatAed(total)} total
          </p>
        </header>

        {tab === "balances" && (
          <BillsPanel
            group={group}
            basePath={base}
            lookupKey={group.shareToken}
            owner={false}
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
      </main>

      <TabBar active={tab} basePath={base} tabs={TABS} />
    </div>
  );
});
