/**
 * What is on screen between tapping something and the next page arriving.
 *
 * Every screen in this app is rendered fresh on each request, and the
 * database is in Mumbai. On a village phone that is often a second or
 * two of nothing at all, which reads as "it didn't work" and gets tapped
 * again. Next.js shows this the instant a navigation starts, so there is
 * never a dead moment.
 *
 * Deliberately plain: no text to translate, nothing that could be
 * mistaken for the page having loaded.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[100dvh] items-center justify-center bg-cream"
    >
      <span className="sr-only">…</span>
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" className="animate-spin" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="#C98A20" strokeWidth="2.4" opacity="0.25" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="#8E2420" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}
