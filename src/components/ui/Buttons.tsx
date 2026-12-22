import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement>;

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon disabled:cursor-default";

export function PrimaryButton({ className = "", ...props }: Props) {
  return (
    <button
      {...props}
      className={`min-h-tap w-full rounded-btn bg-maroon px-4 py-3 text-[15px] font-bold text-cream ${focus} disabled:bg-[#F3EADB] disabled:text-[#6F5D4E] disabled:ring-1 disabled:ring-[#DCCBB0] ${className}`}
    />
  );
}

export function ApproveButton({ className = "", ...props }: Props) {
  return (
    <button
      {...props}
      className={`min-h-tap w-full rounded-btn bg-green px-4 py-3 text-[13.5px] font-bold text-[#F3FAF5] ${focus} ${className}`}
    />
  );
}

export function GhostButton({ className = "", ...props }: Props) {
  return (
    <button
      {...props}
      className={`min-h-tap rounded-btn border border-[#D9BE8E] bg-card px-4 py-3 text-[13px] font-semibold text-[#5C4A3E] ${focus} ${className}`}
    />
  );
}

export function DashedButton({ className = "", ...props }: Props) {
  return (
    <button
      {...props}
      className={`min-h-tap w-full rounded-btn border-[1.5px] border-dashed border-gold bg-[#FFFCF5] px-4 py-3 text-[13.5px] font-bold text-[#8A5A10] ${focus} disabled:border-[#DCCBB0] disabled:bg-transparent disabled:text-[#6F5D4E] ${className}`}
    />
  );
}
