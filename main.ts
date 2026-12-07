import { App, staticFiles } from "fresh";
import type { State } from "./utils.ts";
import { withRequestViewer } from "./lib/viewer.ts";

export const app = new App<State>();

app.use(staticFiles());

// Every route here is reachable only by an unguessable URL. None of it should
// ever reach a search index.
app.use(async (ctx) => {
  return await withRequestViewer(async () => {
    const res = await ctx.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  });
});

app.fsRoutes();
