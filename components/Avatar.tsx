import type { PersonRef } from "../lib/types.ts";
import { avatarSrc, isAvatarId } from "../lib/avatars.ts";
import { initials } from "./initials.ts";

export type AvatarSize = 32 | 40 | 96;

/**
 * A preset face, or initials when none is picked. Never a random face. Safe in
 * server components and islands: it only needs a PersonRef.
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
  return (
    <span
      class={`avatar avatar-${size}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? "true" : undefined}
    >
      {isAvatarId(avatar)
        ? <img src={avatarSrc(avatar)} alt="" width={size} height={size} />
        : label ?? initials([{ id, name }])[id]}
    </span>
  );
}
