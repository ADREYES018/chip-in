import type { Group } from "../../../lib/types.ts";
import TabBar, { type Tab } from "../../../components/TabBar.tsx";
import Logo from "../../../components/Logo.tsx";
import AvatarStack from "../../../components/AvatarStack.tsx";
import BillsPanel from "../../../components/BillsPanel.tsx";
import Receipts from "../../../components/Receipts.tsx";
import PeoplePanel from "../../../components/PeoplePanel.tsx";
import ThemeToggle from "../../../islands/ThemeToggle.tsx";
import JustPlayed from "../../../islands/JustPlayed.tsx";
import HowToUse from "../../../islands/HowToUse.tsx";
import Avatar from "../../../components/Avatar.tsx";
import { safeEqual } from "../../../lib/claim.ts";
import { getRequestViewer } from "../../../lib/viewer.ts";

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
  const viewer = getRequestViewer();
  const actor = viewer?.actor ?? { deviceHash: null };
  const actorPersonId = viewer?.personId ?? null;
  const me = group.people.find((p) => p.id === actorPersonId) ?? null;
  // Only ever compared against stored ids, never printed.
  const [kind, marker] = (just ?? "").split(":");
  const count = group.people.length;

  return (
    <div class="has-tabbar">
      <div
        class="compact-bar fixed top-0 inset-x-0 z-20 opacity-0 pointer-events-none [[data-header-scrolled='1']_&]:opacity-100 [[data-header-scrolled='1']_&]:pointer-events-auto"
        aria-hidden="true"
      >
        <div class="mx-auto flex max-w-[440px] items-center justify-between gap-3 px-5 py-2.5">
          <span class="min-w-0 truncate text-[13px] font-extrabold">
            {group.name}
          </span>
          {me
            ? (
              <span class="flex shrink-0 items-center gap-2 text-[12px] font-bold">
                <Avatar
                  id={me.id}
                  name={me.name}
                  avatar={me.avatar}
                  size={32}
                  decorative
                />
                <span class="max-w-[120px] truncate">You: {me.name}</span>
              </span>
            )
            : (
              <span class="shrink-0 text-[12px] font-bold">
                {count} {count === 1 ? "person" : "people"}
              </span>
            )}
        </div>
      </div>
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
            <div class="flex items-center gap-3">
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
              <HowToUse />
            </div>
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
          {count > 0
            ? me
              ? (
                <div
                  data-tour="identity"
                  class="mt-3 flex min-h-[40px] items-center gap-2 rounded-xl"
                >
                  <Avatar
                    id={me.id}
                    name={me.name}
                    avatar={me.avatar}
                    size={32}
                    decorative
                  />
                  <span class="text-[13px] font-extrabold text-on-header">
                    You are {me.name}
                  </span>
                  <form method="post" action={base} class="ml-auto">
                    <input type="hidden" name="action" value="unclaim-person" />
                    <input type="hidden" name="personId" value={me.id} />
                    <input type="hidden" name="returnTab" value={tab} />
                    <button
                      type="submit"
                      class="min-h-[36px] px-2 text-[12px] font-extrabold text-on-header-muted underline"
                    >
                      Not me
                    </button>
                  </form>
                </div>
              )
              : (
                <div data-tour="identity" class="mt-3 rounded-xl">
                  <p class="text-[12px] font-extrabold uppercase tracking-wider text-on-header-muted">
                    Who are you?
                  </p>
                  <p class="mt-0.5 text-[12px] text-on-header-muted">
                    Tap your face to personalise &amp; mark your payments.
                  </p>
                  <div
                    class="strip mt-1.5"
                    role="group"
                    aria-label="Pick who you are"
                  >
                    {group.people.map((p) => {
                      const taken = Boolean(p.claimHash) &&
                        !safeEqual(p.claimHash, actor.deviceHash ?? undefined);
                      // First-time share visitors have no device cookie yet; the POST handler mints it on claim.
                      const canPick = owner || !taken;
                      return (
                        <form
                          method="post"
                          action={base}
                          class="shrink-0"
                          key={p.id}
                        >
                          <input
                            type="hidden"
                            name="action"
                            value="claim-person"
                          />
                          <input type="hidden" name="personId" value={p.id} />
                          <input type="hidden" name="returnTab" value={tab} />
                          <button
                            type="submit"
                            disabled={!canPick}
                            class={`strip-item ${
                              taken && !owner
                                ? "opacity-50 cursor-not-allowed"
                                : ""
                            }`}
                            aria-label={taken && !owner
                              ? `${p.name} (already claimed on another device)`
                              : p.name}
                          >
                            <Avatar
                              id={p.id}
                              name={p.name}
                              avatar={p.avatar}
                              size={40}
                              decorative
                            />
                            <span class="strip-name text-on-header">
                              {p.name}
                            </span>
                            {taken && !owner
                              ? (
                                <span class="text-[10px] text-on-header-muted">
                                  Taken
                                </span>
                              )
                              : null}
                          </button>
                        </form>
                      );
                    })}
                  </div>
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
