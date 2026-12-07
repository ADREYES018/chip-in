import type { Group } from "../../../lib/types.ts";
import TabBar, { type Tab } from "../../../components/TabBar.tsx";
import Logo from "../../../components/Logo.tsx";
import AvatarStack from "../../../components/AvatarStack.tsx";
import BillsPanel from "../../../components/BillsPanel.tsx";
import Receipts from "../../../components/Receipts.tsx";
import PeoplePanel from "../../../components/PeoplePanel.tsx";
import ThemeToggle from "../../../islands/ThemeToggle.tsx";
import JustPlayed from "../../../islands/JustPlayed.tsx";

const TABS: Tab[] = ["balances", "receipts", "people"];

export function readView(url: string) {
  const { origin, searchParams } = new URL(url);
  const raw = searchParams.get("tab") as Tab;
  return {
    origin,
    tab: TABS.includes(raw) ? raw : "balances" as Tab,
    personId: searchParams.get("person"),
    editId: searchParams.get("edit") ?? undefined,
    just: searchParams.get("just"),
  };
}

/** The group page, for the owner link and the share link. */
export default function GroupScreen(
  { group, owner, view }: {
    group: Group;
    owner: boolean;
    view: ReturnType<typeof readView>;
  },
) {
  const { tab, origin, personId, editId, just } = view;
  const base = owner ? `/g/${group.id}` : `/s/${group.shareToken}`;
  // Only ever compared against stored ids, never printed.
  const [kind, marker] = (just ?? "").split(":");
  const count = group.people.length;

  return (
    <div class="has-tabbar">
      <header class={`ink-header ${tab === "balances" ? "" : "pb-6"}`}>
        <div class="mx-auto w-full max-w-[440px]">
          <div class="flex min-h-[44px] items-center justify-between gap-3">
            {owner
              ? (
                <a href="/" class="flex min-h-[44px] items-center">
                  <Logo height={24} />
                </a>
              )
              : <Logo height={24} />}
            {owner
              ? (
                <a
                  href="/"
                  class="flex min-h-[44px] items-center text-[13px] font-extrabold text-on-header-muted"
                >
                  All groups
                </a>
              )
              : null}
          </div>
          <h1 class="mt-3 break-words text-[30px] leading-tight">
            {group.name}
          </h1>
          {count > 0
            ? (
              <div class="mt-2 flex items-center gap-3">
                <AvatarStack people={group.people} max={6} />
                <span class="text-[13px] font-bold text-on-header-muted">
                  {count} {count === 1 ? "person" : "people"}
                </span>
              </div>
            )
            : null}
        </div>
      </header>

      <main
        class={`mx-auto w-full max-w-[480px] px-5 ${
          tab === "balances" ? "" : "pt-5"
        }`}
      >
        {tab === "balances" && (
          <BillsPanel
            group={group}
            basePath={base}
            lookupKey={owner ? group.id : group.shareToken}
            origin={origin}
            owner={owner}
            justBill={kind === "bill" ? marker : undefined}
            justPaid={kind === "paid" ? marker : undefined}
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
          <>
            <PeoplePanel
              group={group}
              basePath={base}
              canManage={owner}
              editId={editId}
            />
            <section class="mt-8">
              <h2 class="label">Appearance</h2>
              <ThemeToggle />
            </section>
          </>
        )}
      </main>

      <TabBar
        active={tab}
        basePath={base}
        tabs={TABS}
        addHref={count > 0 ? `${base}/add` : undefined}
      />
      {just ? <JustPlayed /> : null}
    </div>
  );
}
