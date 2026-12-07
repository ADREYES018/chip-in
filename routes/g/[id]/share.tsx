import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroup } from "../../../lib/db.ts";
import CopyLink from "../../../islands/CopyLink.tsx";
import PeoplePanel from "../../../components/PeoplePanel.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const group = await getGroup(ctx.params.id);
    if (!group) throw new HttpError(404);
    ctx.state.title = `Share ${group.name}`;
    const origin = new URL(ctx.req.url).origin;
    return page({
      group,
      shareUrl: `${origin}/s/${group.shareToken}`,
    });
  },
});

export default define.page<typeof handler>(function Share({ data }) {
  const { group, shareUrl } = data;
  return (
    <main class="mx-auto min-h-dvh w-full max-w-[480px] px-5 py-7">
      <a
        href={`/g/${group.id}`}
        class="btn btn-ghost -ml-3"
      >
        ← Group
      </a>
      <header class="-mx-5 mt-3 rounded-b-[28px] bg-header px-5 pb-10 pt-5 text-on-header">
        <p class="text-[13px] font-extrabold uppercase tracking-wider text-on-header-muted">
          Invite friends
        </p>
        <h1 class="mt-2 text-[32px] leading-tight">Share {group.name}</h1>
        <p class="mt-2 text-[15px] text-on-header-muted">
          Link holders can add bills and change faces. They can also see
          balances and copy bank details.
        </p>
      </header>

      <section class="card relative -mt-5 p-4">
        <label class="label" for="share-url">Share link</label>
        <CopyLink url={shareUrl} />
      </section>

      <section class="mt-8">
        <PeoplePanel
          group={group}
          basePath={`/s/${group.shareToken}`}
          canManage={false}
        />
      </section>

      <p class="mt-8 text-center text-[13px] text-muted">
        This page is private. Send the share link above to your group.
      </p>
    </main>
  );
});
