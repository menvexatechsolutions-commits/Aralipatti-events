/**
 * The festival ornament.
 *
 * A kolam is a grid of dots with a single unbroken line looped around
 * them, drawn on the doorstep every morning of Pongal. Before this the
 * app had one thin divider and called that the festival; these are the
 * motifs that let a screen look like the week it belongs to without
 * anybody having to read a word.
 *
 * All three are decoration and nothing else, so they are hidden from a
 * screen reader.
 */

/** The dotted corner flourish on a masthead. Mirror it with scaleX(-1). */
export function KolamCorner({
  className = "",
  stroke = "#E7B65C",
  size = 118,
}: {
  className?: string;
  stroke?: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <g fill={stroke} stroke="none">
        <circle cx="18" cy="18" r="1.8" />
        <circle cx="40" cy="18" r="1.8" />
        <circle cx="62" cy="18" r="1.8" />
        <circle cx="18" cy="40" r="1.8" />
        <circle cx="40" cy="40" r="1.8" />
        <circle cx="18" cy="62" r="1.8" />
      </g>
      <path d="M40 18q11 11 0 22t-22 0 0-22 22 0Z" />
      <path d="M62 18q11 11 0 22" />
      <path d="M18 62q11-11 22 0" />
      <path d="M40 40q14 14 30 16" />
      <path d="M40 40q14-14 16-30" />
    </svg>
  );
}

/** The four-petal bloom used as a watermark behind a card. */
export function KolamBloom({
  className = "",
  stroke = "#FFF3DF",
  size = 110,
}: {
  className?: string;
  stroke?: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      stroke={stroke}
      strokeWidth="2"
      aria-hidden="true"
      className={className}
    >
      <circle cx="50" cy="50" r="4" fill={stroke} stroke="none" />
      <path d="M50 18q18 14 0 32T50 18Z" />
      <path d="M82 50q-14 18-32 0T82 50Z" />
      <path d="M50 82q-18-14 0-32T50 82Z" />
      <path d="M18 50q14-18 32 0T18 50Z" />
      <circle cx="50" cy="50" r="40" strokeDasharray="3 7" />
    </svg>
  );
}
