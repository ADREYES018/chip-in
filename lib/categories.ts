/**
 * Bill categories. Free of imports so components and islands can use it. An
 * expense with no category is stored without the field.
 */
export const CATEGORIES = [
  "food",
  "drinks",
  "coffee",
  "ride",
  "stay",
  "groceries",
  "tickets",
  "other",
] as const;

export type Category = typeof CATEGORIES[number];

export function isCategory(value: unknown): value is Category {
  return (CATEGORIES as readonly unknown[]).includes(value);
}
