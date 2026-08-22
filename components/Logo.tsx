/**
 * The Chip In wordmark.
 *
 * A generated raster asset rather than inline SVG, so it is served from
 * static/ and cached.
 *
 * `height` sizes it for chrome like the page header. `block` instead scales it
 * to the container width, for the home page where the wordmark is the hero and
 * a fixed height would leave it stranded in a wide column.
 */
export default function Logo(
  { height = 28, block = false }: { height?: number; block?: boolean },
) {
  if (block) {
    return (
      <img
        src="/wordmark.png"
        alt="Chip In"
        class="mx-auto block h-auto w-full max-w-[320px]"
      />
    );
  }

  return (
    <img
      src="/wordmark.png"
      alt="Chip In"
      height={height}
      style={{ height: `${height}px`, width: "auto" }}
    />
  );
}
