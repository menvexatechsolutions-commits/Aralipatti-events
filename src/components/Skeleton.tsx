/**
 * What a screen looks like while its data is still coming.
 *
 * Deliberately the shape of the real thing: the maroon header is already
 * there, with card-sized grey blocks where the cards will be. A spinner
 * on an empty page says "wait"; this says "it is coming, and here is
 * where it will be", which is the difference between waiting and
 * wondering whether the tap registered.
 */
export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink"
    >
      <span className="sr-only">…</span>

      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <div className="h-3 w-28 rounded bg-cream/25" />
          <div className="h-5 w-16 rounded-full bg-cream/20" />
        </div>
        <div className="mt-2 h-5 w-40 rounded bg-cream/25" />
      </header>

      <div className="flex-1 space-y-3 p-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-card border border-line bg-card p-4"
            // Each card fades in a little after the one above it, so the
            // page reads as filling rather than flashing.
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <div className="h-3.5 w-1/2 rounded bg-[#EFE4D2]" />
            <div className="mt-2 h-2.5 w-3/4 rounded bg-[#F4EBDC]" />
          </div>
        ))}
      </div>
    </main>
  );
}
