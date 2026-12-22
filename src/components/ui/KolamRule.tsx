/** The ornamental divider on the invitation and the sign-in screen. */
export function KolamRule({ className = "", stroke = "#C98A20" }: { className?: string; stroke?: string }) {
  return (
    <svg viewBox="0 0 220 34" width="190" height="29" fill="none" stroke={stroke} strokeWidth="1.4" aria-hidden="true" className={className}>
      <circle cx="110" cy="17" r="7" />
      <circle cx="110" cy="17" r="12.5" />
      <path d="M86 17q12-13 24 0-12 13-24 0zM134 17q-12-13-24 0 12 13 24 0z" />
      <path d="M78 17H40M142 17h38" />
      <circle cx="34" cy="17" r="3.5" />
      <circle cx="186" cy="17" r="3.5" />
      <circle cx="20" cy="17" r="2" />
      <circle cx="200" cy="17" r="2" />
    </svg>
  );
}
