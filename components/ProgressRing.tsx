/** Circular "75% paid". Floors, so it never reads full while money is owed. */
export default function ProgressRing(
  { percent, size = 56, label = "paid", animate }: {
    percent: number;
    size?: number;
    /** Read out after the number. */
    label?: string;
    /** Play the one-shot fill. */
    animate?: boolean;
  },
) {
  const value = Math.floor(Math.min(100, Math.max(0, percent || 0)));

  return (
    <svg
      class={animate ? "progress-ring anim-ring" : "progress-ring"}
      width={size}
      height={size}
      viewBox="0 0 56 56"
      role="img"
      aria-label={`${value}% ${label}`}
    >
      <circle class="ring-track" cx="28" cy="28" r="25" />
      {value > 0
        ? (
          <circle
            class="ring-value"
            cx="28"
            cy="28"
            r="25"
            pathLength="100"
            stroke-dasharray="100"
            stroke-dashoffset={100 - value}
            transform="rotate(-90 28 28)"
          />
        )
        : null}
      <text x="28" y="28" text-anchor="middle" dominant-baseline="central">
        {value}%
      </text>
    </svg>
  );
}
