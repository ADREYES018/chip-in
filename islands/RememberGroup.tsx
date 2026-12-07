import { useEffect } from "preact/hooks";

const KEY = "chip-in.groups";
const LIMIT = 30; // matches the cap in /api/summary

/**
 * Records this group on the device so the home page can link back to it.
 *
 * Renders nothing. Without accounts, a group link that is not bookmarked is
 * gone forever, so opening one is treated as intent to remember it.
 */
export default function RememberGroup(
  { id, name, meId }: { id: string; name: string; meId?: string | null },
) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const existing = raw
        ? JSON.parse(raw) as { id: string; name: string }[]
        : [];
      // Most recent first, no duplicates, and renames overwrite the old label.
      const next = [{ id, name }, ...existing.filter((g) => g.id !== id)]
        .slice(0, LIMIT);
      localStorage.setItem(KEY, JSON.stringify(next));
      if (typeof meId === "string" && meId.length > 0) {
        localStorage.setItem(`chip-in.me.${id}`, meId);
      } else if (meId === null) {
        localStorage.removeItem(`chip-in.me.${id}`);
      }
    } catch {
      // Private browsing or storage disabled. The app still works; the group
      // just will not appear on the home page.
    }
  }, [id, name, meId]);

  return null;
}
