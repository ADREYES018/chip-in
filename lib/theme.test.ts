import { assertEquals } from "@std/assert";
import { THEME_COLOR, THEME_SCRIPT } from "./theme.ts";

function boot(
  stored: string | null,
  systemDark: boolean,
  blocked = false,
) {
  const attrs: Record<string, string> = {};
  let color = "";
  const document = {
    documentElement: {
      style: {},
      setAttribute: (k: string, v: string) => attrs[k] = v,
    },
    querySelector: () => ({
      setAttribute: (_: string, v: string) => color = v,
    }),
  };
  const media = { matches: systemDark, addEventListener: () => {} };
  const storage = {
    getItem: () => {
      if (blocked) throw new Error("blocked");
      return stored;
    },
    setItem: (_: string, v: string) => {
      if (blocked) throw new Error("blocked");
      stored = v;
    },
  };
  const window: { chipInTheme?: (c: string) => void } = {};
  new Function(
    "document",
    "matchMedia",
    "localStorage",
    "addEventListener",
    "window",
    THEME_SCRIPT,
  )(document, () => media, storage, () => {}, window);
  return {
    set: window.chipInTheme!,
    theme: () => attrs["data-theme"],
    color: () => color,
    stored: () => stored,
  };
}

Deno.test("theme follows the system until a choice is stored", () => {
  assertEquals(boot(null, true).theme(), "dark");
  assertEquals(boot(null, false).theme(), "light");
  assertEquals(boot("system", true).theme(), "dark");
  assertEquals(boot("junk", false).theme(), "light");
  assertEquals(boot("light", true).theme(), "light");
  assertEquals(boot("dark", false).color(), THEME_COLOR.dark);
});

Deno.test("choosing a theme applies and stores it", () => {
  const page = boot(null, false);
  page.set("dark");
  assertEquals([page.theme(), page.stored()], ["dark", "dark"]);
  page.set("system");
  assertEquals([page.theme(), page.stored()], ["light", "system"]);
});

Deno.test("blocked storage still switches the theme", () => {
  const page = boot(null, false, true);
  page.set("dark");
  assertEquals(page.theme(), "dark");
});
