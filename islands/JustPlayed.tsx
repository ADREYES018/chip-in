import { useEffect } from "preact/hooks";

/**
 * The server has already played the ?just= animation. This drops the marker so
 * a reload or a copied address does not play it again.
 */
export default function JustPlayed() {
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.delete("just");
    history.replaceState(history.state, "", url);
  }, []);
  return null;
}
