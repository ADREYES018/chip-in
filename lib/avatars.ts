/**
 * Preset faces served from static/avatars. Kept free of imports so components
 * and islands can use it without pulling the database into the client bundle.
 */

/** "01" to "96", nothing else. */
export function isAvatarId(value: unknown): value is string {
  return typeof value === "string" &&
    /^(0[1-9]|[1-8][0-9]|9[0-6])$/.test(value);
}

/** Custom uploaded avatar served from `/api/<shareToken>/avatar?person=<id>&v=<ver>`. */
export function isCustomAvatar(value: unknown): value is string {
  return typeof value === "string" &&
    /^\/api\/[a-z0-9]+\/avatar\?person=[a-z0-9]+&v=[a-z0-9]+$/i.test(value);
}

export const AVATAR_IDS: readonly string[] = Array.from(
  { length: 96 },
  (_, i) => String(i + 1).padStart(2, "0"),
);

export const avatarSrc = (id: string) =>
  isCustomAvatar(id) ? id : `/avatars/${id}.jpg`;
