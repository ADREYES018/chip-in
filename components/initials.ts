import type { PersonRef } from "../lib/types.ts";

/** Short, distinct labels for the person circles: "B", or "An" and "Ad". */
export function initials(people: PersonRef[]): Record<string, string> {
  const first = (name: string) => (Array.from(name)[0] ?? "?").toUpperCase();
  const longer = (name: string) => {
    const words = name.split(/\s+/);
    return words.length > 1
      ? first(name) + first(words[words.length - 1])
      : first(name) + (Array.from(name)[1] ?? "");
  };
  const count = (labels: string[], label: string) =>
    labels.filter((l) => l === label).length;

  const short = people.map((p) => first(p.name));
  const labels = people.map((p, i) =>
    count(short, short[i]) === 1 ? short[i] : longer(p.name)
  );

  return Object.fromEntries(
    people.map((p, i) => [
      p.id,
      count(labels, labels[i]) === 1 ? labels[i] : `${short[i]}${i + 1}`,
    ]),
  );
}
