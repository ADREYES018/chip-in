import { assertEquals } from "@std/assert";
import { formatAed, parseAed, splitEqually } from "./money.ts";

Deno.test("parseAed handles whole and decimal amounts", () => {
  assertEquals(parseAed("45"), 4500);
  assertEquals(parseAed("45.5"), 4550);
  assertEquals(parseAed("45.50"), 4550);
  assertEquals(parseAed("0.01"), 1);
  assertEquals(parseAed(" 1,234.99 "), 123499);
});

Deno.test("parseAed rejects junk and non-positive amounts", () => {
  assertEquals(parseAed(""), null);
  assertEquals(parseAed("abc"), null);
  assertEquals(parseAed("45.999"), null);
  assertEquals(parseAed("-45"), null);
  assertEquals(parseAed("0"), null);
});

Deno.test("formatAed round-trips through parseAed", () => {
  for (const input of ["45", "45.50", "0.01", "1234.99"]) {
    const fils = parseAed(input)!;
    assertEquals(parseAed(formatAed(fils)), fils);
  }
});

Deno.test("formatAed pads fils correctly", () => {
  assertEquals(formatAed(4500), "45.00");
  assertEquals(formatAed(4505), "45.05");
  assertEquals(formatAed(1), "0.01");
  assertEquals(formatAed(-4550), "-45.50");
});

Deno.test("splitEqually divides evenly when it can", () => {
  assertEquals(splitEqually(9000, 3), [3000, 3000, 3000]);
});

Deno.test("splitEqually gives the remainder to the earliest shares", () => {
  // 100 fils across 3 = 33.33..., 1 fil left over.
  assertEquals(splitEqually(100, 3), [34, 33, 33]);
  // 10 fils across 4 = 2.5, 2 fils left over.
  assertEquals(splitEqually(10, 4), [3, 3, 2, 2]);
});

Deno.test("splitEqually always sums back to the original amount", () => {
  for (const amount of [1, 7, 100, 4550, 123499]) {
    for (const count of [1, 2, 3, 4, 7]) {
      const shares = splitEqually(amount, count);
      assertEquals(shares.reduce((a, b) => a + b, 0), amount);
    }
  }
});

Deno.test("splitEqually handles a zero-person split", () => {
  assertEquals(splitEqually(1000, 0), []);
});
