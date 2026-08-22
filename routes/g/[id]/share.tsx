import { HttpError, page } from "fresh";
import { define } from "../../../utils.ts";
import { getGroup } from "../../../lib/db.ts";
import CopyLink from "../../../islands/CopyLink.tsx";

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
    <main class="mx-auto w-full max-w-[480px] px-5 py-10">
      <a
        href={`/g/${group.id}`}
        class="text-[13px] font-extrabold uppercase tracking-wider text-accent"
      >
        ← Back
      </a>
      <h1 class="mt-4 text-[32px] leading-tight">Share {group.name}</h1>
      <p class="mt-2 text-[15px] text-muted">
        Anyone with this link can see the balances, copy bank details, and add
        an expense they paid for. They cannot delete anything, edit people, or
        rename the group.
      </p>

      <div class="mt-6">
        <CopyLink url={shareUrl} />
      </div>

      <div class="mt-8 card border-negative bg-negative-soft p-4">
        <p class="text-[13px] font-extrabold uppercase tracking-wider text-negative">
          Do not share this page's own URL
        </p>
        <p class="mt-1 text-[13px] font-bold leading-relaxed">
          The address in your browser bar is your private editing link. Send the
          link in the box above instead.
        </p>
      </div>
    </main>
  );
});
