import type { PersonRef } from "../lib/types.ts";
import Avatar, { type AvatarSize } from "./Avatar.tsx";
import { initials } from "./initials.ts";

/** Overlapping faces, with "+N" for whoever does not fit. */
export default function AvatarStack(
  { people, max = 4, size = 32 }: {
    people: PersonRef[];
    max?: number;
    size?: AvatarSize;
  },
) {
  if (people.length === 0) return null;
  const short = initials(people);
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const rest = people.length - shown.length;

  return (
    <span
      class="avatar-stack"
      role="img"
      aria-label={people.map((p) => p.name).join(", ")}
    >
      {shown.map((p) => (
        <Avatar
          key={p.id}
          id={p.id}
          name={p.name}
          avatar={p.avatar}
          size={size}
          label={short[p.id]}
          decorative
        />
      ))}
      {rest > 0
        ? (
          <span class={`avatar avatar-${size}`} aria-hidden="true">
            +{rest}
          </span>
        )
        : null}
    </span>
  );
}
