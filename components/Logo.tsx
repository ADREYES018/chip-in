/**
 * The Chip In logo: a hand-drawn monoline wordmark whose C is the mark,
 * a coin going into it. Inline SVG so it needs no font and follows the theme (letters use
 * currentColor). The coin drops in once; see .logo-coin in styles below.
 */
export default function Logo(
  { height = 28, block = false }: { height?: number; block?: boolean },
) {
  return (
    <svg
      viewBox="-4 0 353 140"
      role="img"
      aria-label="Chip In"
      class={block ? "mx-auto block h-auto w-full max-w-[320px]" : "block"}
      style={block ? undefined : { height: `${height}px`, width: "auto" }}
    >
      <style>
        {`.logo-coin{animation:logo-coin .6s cubic-bezier(.23,1,.32,1) both}
@keyframes logo-coin{from{transform:translateX(22px);opacity:0}}
@media (prefers-reduced-motion:reduce){.logo-coin{animation:none}}`}
      </style>
      <path
        d="M51 49A30 30 0 1 0 51 91"
        fill="none"
        stroke="#0BA360"
        stroke-width="15"
        stroke-linecap="round"
      />
      <circle class="logo-coin" cx="54" cy="70" r="9" fill="currentColor" />
      <g
        transform="translate(5,0)"
        fill="none"
        stroke="currentColor"
        stroke-width="15"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M78 100V14M78 63a23 23 0 0 1 46 0v37M148 43V100M172 43V128M264 43V100M290 100V43M290 63a23 23 0 0 1 46 0v37" />
        <circle cx="202" cy="70" r="30" />
        <circle cx="148" cy="17" r="9" fill="currentColor" stroke="none" />
        <circle cx="264" cy="17" r="9" fill="#0BA360" stroke="none" />
      </g>
    </svg>
  );
}
