import { assertEquals } from "@std/assert";
import { formatIban, looksLikeIban, maskIban, normalizeIban } from "./iban.ts";

Deno.test("normalizeIban strips spaces and uppercases", () => {
  assertEquals(normalizeIban(" ae07 0331 2345 "), "AE0703312345");
});

Deno.test("looksLikeIban accepts a real-shaped UAE IBAN", () => {
  assertEquals(looksLikeIban("AE07 0331 2345 6789 0123 456"), true);
  assertEquals(looksLikeIban("ae070331234567890123456"), true);
});

Deno.test("looksLikeIban rejects junk", () => {
  assertEquals(looksLikeIban(""), false);
  assertEquals(looksLikeIban("hello"), false);
  assertEquals(looksLikeIban("1234567890123456"), false);
  assertEquals(looksLikeIban("AE07"), false);
});

Deno.test("formatIban groups into fours", () => {
  assertEquals(
    formatIban("AE070331234567890123456"),
    "AE07 0331 2345 6789 0123 456",
  );
});

Deno.test("maskIban keeps the prefix and last four, and stays short", () => {
  const masked = maskIban("AE070331234567890123456");
  assertEquals(masked, "AE07 •••• 3456");
  assertEquals(masked.length < 20, true);
});

Deno.test("maskIban leaves a very short value alone", () => {
  assertEquals(maskIban("AE0703"), "AE0703");
});
