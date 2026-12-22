/**
 * 1-2-3 in gold, silver and bronze. Places beyond the big prizes are quiet,
 * because a 4th place is recognition, not a prize (D9).
 */
export function PlaceBadge({ place, motivational = false }: { place: number; motivational?: boolean }) {
  const colour = motivational
    ? "bg-quiet text-ink"
    : place === 1
      ? "bg-gold-soft text-ink"
      : place === 2
        ? "bg-silver text-ink"
        : place === 3
          ? "bg-bronze text-ink"
          : "bg-quiet text-ink";

  return (
    <span
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold ${colour}`}
    >
      {place}
    </span>
  );
}
