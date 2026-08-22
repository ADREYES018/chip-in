import { page } from "fresh";
import { define } from "../utils.ts";
import { createGroup } from "../lib/db.ts";
import Logo from "../components/Logo.tsx";
import RecentGroups from "../islands/RecentGroups.tsx";

export const handler = define.handlers({
  GET(ctx) {
    ctx.state.title = "Split a bill";
    return page();
  },
  async POST(ctx) {
    const form = await ctx.req.formData();
    const name = String(form.get("name") ?? "").trim();
    if (name === "") {
      ctx.state.title = "Split a bill";
      return page({ error: "Give the group a name." });
    }
    const group = await createGroup(name.slice(0, 60));
    return new Response(null, {
      status: 303,
      headers: { Location: `/g/${group.id}` },
    });
  },
});

export default define.page<typeof handler>(function Home({ data }) {
  return (
    <main class="mx-auto flex min-h-screen w-full max-w-[480px] flex-col justify-center px-5 py-16">
      <h1>
        <Logo block />
      </h1>
      <p class="mt-3 text-[17px] text-muted">
        Track who paid for what. We work out who owes who.
      </p>

      <div class="mt-8">
        <RecentGroups />
      </div>

      <form method="post" class="flex flex-col gap-3">
        <div>
          <label class="label" for="name">Group name</label>
          <input
            id="name"
            name="name"
            class="input"
            placeholder="Weekend trip"
            maxLength={60}
            required
            autoComplete="off"
          />
        </div>
        {data?.error
          ? <p class="text-[13px] font-bold text-negative">{data.error}</p>
          : null}
        <button type="submit" class="btn btn-primary">Create group</button>
      </form>

      <p class="mt-6 text-[13px] leading-relaxed text-muted">
        No sign-up. Groups you open are remembered on this device only, so keep
        the link if you want it on your phone too.
      </p>
    </main>
  );
});
