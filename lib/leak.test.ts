import { assertEquals } from "@std/assert";

/**
 * Guards against a bug that has now appeared twice: island props are
 * serialized into the page HTML, so handing an island a full Person leaks
 * every IBAN in the group into the page source.
 *
 * A type alone does not prevent it — someone can widen a prop back to Person
 * without noticing. This reads the source and fails if an island declares a
 * prop typed as Person, or if a route hands `group.people` straight to one.
 */

const ISLANDS = "islands";
const ROUTES = "routes";

async function readAll(dir: string): Promise<[string, string][]> {
  const out: [string, string][] = [];
  for await (const entry of Deno.readDir(dir)) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) {
      out.push(...await readAll(path));
    } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
      out.push([path, await Deno.readTextFile(path)]);
    }
  }
  return out;
}

Deno.test("no island declares a prop typed as the full Person", async () => {
  for (const [path, src] of await readAll(ISLANDS)) {
    const offending = /:\s*Person(\[\])?\s*[;,}]/.test(src);
    assertEquals(
      offending,
      false,
      `${path} takes a full Person as a prop. Island props are serialized into
       the page HTML, so this publishes every IBAN. Use PersonRef instead.`,
    );
  }
});

Deno.test("no route hands group.people straight to an island", async () => {
  // Server components in components/ render on the server and their props are
  // never serialized, so passing them the full Person is fine. Only islands
  // are a problem, so resolve which imported names are islands first.
  for (const [path, src] of await readAll(ROUTES)) {
    const islandNames = [...src.matchAll(
      /import\s+(\w+)\s+from\s+"[^"]*islands\/\w+\.tsx"/g,
    )].map((m) => m[1]);

    for (const name of islandNames) {
      const usage = new RegExp(
        `<${name}[^>]*people=\\{group\\.people\\}`,
        "s",
      );
      assertEquals(
        usage.test(src),
        false,
        `${path} passes group.people to the island <${name}>, which serializes
         every IBAN into the page. Map it to { id, name } first.`,
      );
    }
  }
});
