import type { ReactNode } from "react";

/**
 * Every screen sits in this. Phone-first: the content column is capped so the
 * app reads the same on a phone and on a laptop.
 */
export function AppShell({
  children,
  fixed = false,
}: {
  children: ReactNode;
  /**
   * The screen is exactly one phone tall and a child scrolls inside it,
   * so a bar at the bottom stays at the bottom.
   *
   * Without this the column only has a *minimum* height, so a child
   * asking for `flex-1` gets no bounded height, nothing scrolls inside,
   * and the bar at the foot sits below the whole list instead of on the
   * screen. On a list of twenty-two competitions that is the difference
   * between a way out and no way out.
   *
   * A screen that does not scroll a child of its own must leave this
   * off, or its content would be cut at the fold.
   */
  fixed?: boolean;
}) {
  return (
    <div className={`bg-cream font-tamil text-ink ${fixed ? "h-dvh overflow-hidden" : "min-h-dvh"}`}>
      <div
        className={`mx-auto flex w-full max-w-[480px] flex-col bg-cream ${
          fixed ? "h-full" : "min-h-dvh"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function ScreenBody({ children }: { children: ReactNode }) {
  return <main className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-5 pt-3">{children}</main>;
}

export function ScreenFooter({ children }: { children: ReactNode }) {
  return <div className="shrink-0 border-t border-line bg-cream px-4 pb-4 pt-3">{children}</div>;
}
