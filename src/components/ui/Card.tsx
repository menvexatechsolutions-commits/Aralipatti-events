import type { ReactNode } from "react";

export function Card({
  children,
  tone = "plain",
  className = "",
}: {
  children: ReactNode;
  tone?: "plain" | "accent" | "warm" | "good";
  className?: string;
}) {
  const tones = {
    plain: "bg-card border-line",
    accent: "bg-card border-maroon border-[1.5px]",
    warm: "bg-tint border-[#E8D4AE]",
    good: "bg-green-pale border-[#C6E0CE]",
  } as const;

  return <section className={`rounded-card border p-3.5 ${tones[tone]} ${className}`}>{children}</section>;
}

export function CardTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div>
      <h2 className="text-[14.5px] font-bold leading-snug">{children}</h2>
      {sub ? <p className="mt-0.5 text-[11.5px] text-muted">{sub}</p> : null}
    </div>
  );
}
