import type { PersonRef } from "../lib/types.ts";
import { avatarSrc, isAvatarId, isCustomAvatar } from "../lib/avatars.ts";
import { initials } from "./initials.ts";

export type AvatarSize = 32 | 40 | 96;

/**
 * A preset or uploaded face, or initials when none is picked. Never a random
 * face. Safe in server components and islands: it only needs a PersonRef.
 */
export default function Avatar(
  { id, name, avatar, size = 40, label, decorative }: PersonRef & {
    size?: AvatarSize;
    /** Initials to show, e.g. initials(people)[id] to keep them distinct. */
    label?: string;
    /** Set when the name is already written next to it. */
    decorative?: boolean;
  },
) {
  const hasFace = isAvatarId(avatar) || isCustomAvatar(avatar);
  return (
    <span
      class={`avatar avatar-${size}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? "true" : undefined}
    >
      {hasFace
        ? (
          <img
            src={avatarSrc(avatar)}
            alt=""
            width={size}
            height={size}
            class="h-full w-full object-cover"
          />
        )
        : label ?? initials([{ id, name }])[id]}
    </span>
  );
}
