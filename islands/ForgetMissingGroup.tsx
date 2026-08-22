import { useEffect } from "preact/hooks";

const KEY = "chip-in.groups";

/**
 * Drops a remembered group the server no longer has.
 *
 * A group id survives in localStorage long after the group itself is gone —
 * wiped KV, a link from another deployment. Without this the home page keeps
 * offering a link that can only ever 404, and there is no way to tell a dead
 * entry from a live one by looking at it.
 */
export default function ForgetMissingGroup() {
  useEffect(() => {
    const match = location.pathname.match(/^\/g\/([0-9a-f]{32})/);
    if (!match) return;
    const id = match[1];

    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const existing = JSON.parse(raw) as { id: string; name: string }[];
      const next = existing.filter((g) => g.id !== id);
      if (next.length !== existing.length) {
        localStorage.setItem(KEY, JSON.stringify(next));
      }
    } catch {
      // Private browsing or storage disabled. Nothing to forget.
    }
  }, []);

  return null;
}
