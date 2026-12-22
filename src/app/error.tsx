"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * When something breaks on the day.
 *
 * It says plainly that the data is safe, because the first thought of
 * somebody seeing an error mid-event is that the morning's winners have
 * been lost. They have not: nothing is stored in the page.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col items-center justify-center gap-3 bg-cream px-6 text-center text-ink">
      <p className="text-[15px] font-semibold">ஏதோ தவறு நடந்துவிட்டது</p>
      <p className="text-[13px] text-muted">Something went wrong.</p>
      <p className="text-[12px] leading-relaxed text-muted">
        பதிவு செய்த தகவல்கள் பாதுகாப்பாக உள்ளன.
        <br />
        Nothing you saved has been lost.
      </p>

      <div className="mt-2 flex w-full flex-col gap-2">
        <button
          type="button"
          onClick={reset}
          className="h-12 rounded-btn bg-maroon text-[13.5px] font-bold text-[#FFF3DF]"
        >
          மீண்டும் முயற்சி · Try again
        </button>
        <Link
          href="/"
          className="flex h-12 items-center justify-center rounded-btn border border-field-line bg-white text-[13.5px] font-bold text-ink"
        >
          முகப்பு · Home
        </Link>
      </div>
    </main>
  );
}
