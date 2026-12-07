import { assertEquals, assertStringIncludes } from "@std/assert";
import type { Group } from "./types.ts";
import { receiptText } from "../components/receipt.ts";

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

Deno.test("no island declares an Expense prop", async () => {
  for (const [path, src] of await readAll(ISLANDS)) {
    assertEquals(
      /:\s*Expense(\[\])?\s*[;,}]/.test(src),
      false,
      `${path} exposes Expense to an island.`,
    );
  }
});

Deno.test("no island source references server-only claim data or device cookie", async () => {
  for (const [path, src] of await readAll(ISLANDS)) {
    assertEquals(
      /claimHash|createdByHash|chip_in_device/.test(src),
      false,
      `${path} references server-only identity data.`,
    );
  }
});

Deno.test("no route or component passes server-only hashes as JSX props", async () => {
  const sources = [...await readAll(ROUTES), ...await readAll("components")];
  for (const [path, src] of sources) {
    assertEquals(
      /\b(?:claimHash|createdByHash)=/.test(src),
      false,
      `${path} passes a server-only hash as a prop.`,
    );
  }
});

Deno.test("no route hands group.people straight to an island", async () => {
  // Server components in components/ render on the server and their props are
  // never serialized, so passing them the full Person is fine. Only islands
  // are a problem, so resolve which imported names are islands first.
  // components/ is checked too, because some of them render islands.
  const sources = [
    ...await readAll(ROUTES),
    ...await readAll("components"),
  ];
  for (const [path, src] of sources) {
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

Deno.test("face picker receives only public face fields", async () => {
  const source = await Deno.readTextFile("components/PeoplePanel.tsx");
  const calls = [...source.matchAll(/<AvatarPicker\b([\s\S]*?)\/>/g)];
  assertEquals(calls.length, 3);
  for (const [, props] of calls) {
    assertStringIncludes(props, "id=");
    assertStringIncludes(props, "name=");
    assertStringIncludes(props, "avatar=");
    assertEquals(/\b(?:iban|accountName|group\.id)\b/.test(props), false);
  }
});

Deno.test("copied receipt text has the share link, no secrets", () => {
  const iban = "AE070331234567890123456";
  const person = (id: string, name: string) => ({
    id,
    name,
    iban,
    accountName: "Secret Account",
  });
  const group: Group = {
    id: "owner-secret-id",
    shareToken: "share-token",
    name: "Trip",
    people: [person("a", "Ana"), person("b", "Ben")],
    expenses: [{
      id: "e",
      description: "Dinner",
      amountFils: 1000,
      paidBy: "a",
      sharedBy: ["a", "b"],
      createdAt: 0,
    }],
    settlements: [],
    createdAt: 0,
  };

  for (const id of ["a", "b"]) {
    const text = receiptText(group, id, "https://example.test");
    assertStringIncludes(text, "https://example.test/s/share-token");
    assertEquals(text.includes(group.id), false);
    assertEquals(text.includes(iban), false);
    assertEquals(text.includes("Secret Account"), false);
  }
  assertStringIncludes(
    receiptText(group, "b", "https://example.test"),
    "Still owes Ana: AED 5.00",
  );
});
