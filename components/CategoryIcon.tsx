import { type Category, isCategory } from "../lib/categories.ts";

const PATHS: Record<Category, string> = {
  // Fork and knife.
  food: "M5 2v5a2 2 0 0 0 4 0V2M7 2v16M15 18V2c-2 1-3 4-3 8h3",
  // Cocktail glass.
  drinks: "M3 3h14l-7 8zM10 11v6M6 17h8",
  // Cup and steam.
  coffee: "M3 8h11v5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM14 9h1.5a2.5 2.5 0 0 1 0 " +
    "5H14M7 2v3M11 2v3",
  // Car.
  ride: "M3 15v-5l2-5h10l2 5v5H3zM3 10h14M5 15v2M15 15v2M6 12.5h1M13 12.5h1",
  // Bed.
  stay: "M2 4v13M2 13h16v4M18 13v-2a3 3 0 0 0-3-3H9v5M5.5 8.5h.01",
  // Basket.
  groceries: "M2 8h16l-2 9H4zM6 8l3-5M14 8l-3-5M8 11v3M12 11v3",
  // Ticket.
  tickets: "M2 6h16v2.5a1.5 1.5 0 0 0 0 3V14H2v-2.5a1.5 1.5 0 0 0 0-3zM12.5 " +
    "6v1.5M12.5 9.5v1M12.5 12.5V14",
  // Three dots.
  other: "M4 10h.01M10 10h.01M16 10h.01",
};

/** Takes its colour from the text around it. No category shows "other". */
export default function CategoryIcon(
  { category, size = 20, label }: {
    category?: string;
    size?: number;
    /** Omit when the category is also written out. */
    label?: string;
  },
) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
    >
      <path d={PATHS[isCategory(category) ? category : "other"]} />
    </svg>
  );
}
