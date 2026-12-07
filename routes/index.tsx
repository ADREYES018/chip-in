// The one dangerouslySetInnerHTML below is RETURNING_SCRIPT, a static string
// from our own source with no request data in it.
// deno-lint-ignore-file react-no-danger
import { page } from "fresh";
import { define } from "../utils.ts";
import { createGroup } from "../lib/db.ts";
import { parseNames } from "../lib/names.ts";
import Logo from "../components/Logo.tsx";
import Home from "../islands/Home.tsx";

// A whole group is one KV value, so keep the starting list bounded.
const MAX_PEOPLE = 50;

// Runs synchronously before <Home /> parses so returning users do not see the
// first-run welcome state flash before hydration.
const RETURNING_SCRIPT = `(function () {
  try {
    var raw = localStorage.getItem("chip-in.groups");
    var list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list) && list.length > 0) {
      document.documentElement.setAttribute("data-returning", "1");
    }
  } catch (e) {}
})();`;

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
    <div class="mx-auto min-h-screen w-full max-w-[480px]">
      <header class="ink-header">
        <h1 class="text-on-header">
          <Logo height={30} />
        </h1>
        <p class="mt-4 text-[13px] font-bold text-on-header-muted">
          Split bills with friends
        </p>
        <p class="mt-0.5 text-[22px] font-extrabold leading-tight text-on-header">
          See who owes what, fast
        </p>
      </header>

      <script dangerouslySetInnerHTML={{ __html: RETURNING_SCRIPT }} />

      <main class="px-5 pb-12">
        <Home error={data.error} initialNames={data.names} />

        <p class="mt-6 text-[13px] leading-relaxed text-muted">
          No sign-up. Groups you open are remembered on this device only, so
          keep the link if you want it on your phone too.
        </p>
      </main>
    </div>
  );
});
