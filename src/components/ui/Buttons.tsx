"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";

/**
 * Every button in the app runs through here, and every one of them knows
 * when it is busy.
 *
 * The reason is the field, not the code. An organiser stands at the
 * finish line on a phone with one bar of signal and taps "Save". Nothing
 * visible happens for two seconds, so they tap it again, and again. On
 * paper that is a scribble; here it was three identical winners in the
 * approval queue.
 *
 * So a button that is waiting does three things at once: it shows a
 * spinner, it greys itself out, and it refuses the second tap outright —
 * belt and braces, because `disabled` arrives a frame late on a slow
 * phone and the tap that caused the trouble is the one in that frame.
 *
 * A caller that already tracks its own pending state passes `busy`. A
 * caller whose `onClick` returns a promise needs to pass nothing: the
 * button waits for the promise itself.
 */

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  /** May return a promise. While it is unsettled the button is busy. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => unknown;
  /** For callers that track their own pending state, e.g. useTransition. */
  busy?: boolean;
  children?: ReactNode;
};

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon disabled:cursor-default";

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      aria-hidden="true"
      className={`animate-spin ${className}`}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.6" opacity="0.28" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function useAsyncClick(
  onClick: Props["onClick"],
  busyProp: boolean | undefined,
  disabled: boolean | undefined,
) {
  const [waiting, setWaiting] = useState(false);
  const alive = useRef(true);
  // A ref, not state: a second tap in the same frame must see the first
  // one, and state does not update until the next render.
  const inFlight = useRef(false);

  useEffect(() => () => { alive.current = false; }, []);

  const busy = waiting || busyProp === true;

  const handle = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (disabled || busyProp || inFlight.current) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!onClick) return;

      const out = onClick(e);
      if (!(out instanceof Promise)) return;

      inFlight.current = true;
      setWaiting(true);
      void out.finally(() => {
        inFlight.current = false;
        if (alive.current) setWaiting(false);
      });
    },
    [onClick, disabled, busyProp],
  );

  return { busy, handle };
}

function base(
  { className, children, onClick, busy: busyProp, disabled, ...rest }: Props,
  styles: string,
  spinnerSide: "start" | "only" = "start",
) {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { busy, handle } = useAsyncClick(onClick, busyProp, disabled);

  return (
    <button
      {...rest}
      onClick={handle}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${styles} ${focus} ${className ?? ""}`}
    >
      <span className="inline-flex items-center justify-center gap-2">
        {busy ? <Spinner /> : null}
        <span className={busy && spinnerSide === "only" ? "sr-only" : undefined}>{children}</span>
      </span>
    </button>
  );
}

export function PrimaryButton(props: Props) {
  return base(
    props,
    "min-h-tap w-full rounded-btn bg-maroon px-4 py-3 text-[15px] font-bold text-cream disabled:bg-[#F3EADB] disabled:text-[#6F5D4E] disabled:ring-1 disabled:ring-[#DCCBB0]",
  );
}

export function ApproveButton(props: Props) {
  return base(
    props,
    "min-h-tap w-full rounded-btn bg-green px-4 py-3 text-[13.5px] font-bold text-[#F3FAF5] disabled:bg-[#CFE0D4] disabled:text-[#5C6F60]",
  );
}

export function GhostButton(props: Props) {
  return base(
    props,
    "min-h-tap rounded-btn border border-[#D9BE8E] bg-card px-4 py-3 text-[13px] font-semibold text-[#5C4A3E] disabled:border-[#E4D6BD] disabled:text-[#8D7D6E]",
  );
}

export function DashedButton(props: Props) {
  return base(
    props,
    "min-h-tap w-full rounded-btn border-[1.5px] border-dashed border-gold bg-[#FFFCF5] px-4 py-3 text-[13.5px] font-bold text-[#8A5A10] disabled:border-[#DCCBB0] disabled:bg-transparent disabled:text-[#6F5D4E]",
  );
}
