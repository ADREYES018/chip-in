import { page } from "fresh";
import { define } from "../utils.ts";
import { createGroup } from "../lib/db.ts";
import { parseNames } from "../lib/names.ts";
import Logo from "../components/Logo.tsx";
import Home from "../islands/Home.tsx";

// A whole group is one KV value, so keep the starting list bounded.
const MAX_PEOPLE = 50;

export const handler = define.handlers({
  GET(ctx) {
    ctx.state.title = "Split a bill";
    return page({ error: undefined, names: "" });
  },
  async POST(ctx) {
    const form = await ctx.req.formData();
    const name = String(form.get("name") ?? "").trim();
    const raw = String(form.get("names") ?? "").slice(0, 1000);
    if (name === "") {
      ctx.state.title = "Split a bill";
      return page({ error: "Give the group a name.", names: raw });
    }
    const names = parseNames(raw).slice(0, MAX_PEOPLE);
    const group = await createGroup(name.slice(0, 60), names);
    const next = names.length > 0 ? "/add" : "?tab=people";
    return new Response(null, {
      status: 303,
      headers: { Location: `/g/${group.id}${next}` },
    });
  },
});

export default define.page<typeof handler>(function HomePage({ data }) {
  return (
    <main class="mx-auto min-h-screen w-full max-w-[480px] px-5 py-8">
      <header class="flex min-h-11 items-center justify-between gap-3">
        <h1>
          <Logo height={36} />
        </h1>
        <a href="#new" class="btn btn-secondary min-h-11 !text-[13px]">
          New group
        </a>
      </header>

      <Home error={data.error} initialNames={data.names} />

      <p class="mt-6 text-[13px] leading-relaxed text-muted">
        No sign-up. Groups you open are remembered on this device only, so keep
        the link if you want it on your phone too.
      </p>
    </main>
  );
});
