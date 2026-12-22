import type { InputHTMLAttributes, ReactNode } from "react";

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  children?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id">;

/** Label plus input. 48px tall, because this is used outdoors, one-handed. */
export function Field({ id, label, hint, children, className = "", ...input }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11.5px] font-semibold text-[#4A3B32]">
        {label}
      </label>
      {children ?? (
        <input
          id={id}
          {...input}
          className={`min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[14.5px] text-ink placeholder:text-[#A5937F] focus:border-maroon focus:outline-none ${className}`}
        />
      )}
      {hint ? <p className="mt-1.5 text-[10px] text-muted">{hint}</p> : null}
    </div>
  );
}
