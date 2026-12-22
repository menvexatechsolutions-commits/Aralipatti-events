import type { ReactNode } from "react";

/**
 * Every screen sits in this. Phone-first: the content column is capped so the
 * app reads the same on a phone and on a laptop.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-cream text-ink font-tamil">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-cream">{children}</div>
    </div>
  );
}

export function ScreenBody({ children }: { children: ReactNode }) {
  return <main className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-5 pt-3">{children}</main>;
}

export function ScreenFooter({ children }: { children: ReactNode }) {
  return <div className="shrink-0 border-t border-line bg-cream px-4 pb-4 pt-3">{children}</div>;
}
