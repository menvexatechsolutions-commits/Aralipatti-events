export function ProgressBar({
  value,
  max,
  tone = "gold",
}: {
  value: number;
  max: number;
  tone?: "gold" | "green";
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      className="h-[7px] overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <div
        className={`h-full ${tone === "green" ? "bg-green" : "bg-gold"}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
