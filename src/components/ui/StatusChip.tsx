import type { ReactNode } from "react";

const tones = {
  quiet: "bg-tint text-[#5C4A3E]",
  waiting: "bg-[#FBE9D0] text-[#8A5A10]",
  pending: "bg-[#EDE6F5] text-[#51407A]",
  done: "bg-[#E3F0E7] text-[#27603F]",
  dark: "bg-maroon text-cream",
} as const;

export function StatusChip({
  children,
  tone = "quiet",
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
}) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}
