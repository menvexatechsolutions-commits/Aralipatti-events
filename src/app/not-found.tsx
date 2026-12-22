import Link from "next/link";

/**
 * A wrong address should not be a dead end.
 *
 * Plain English and Tamil together rather than through the language
 * provider: somebody reaching this page may have mistyped a link from a
 * poster, and the page should work before anything else does.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col items-center justify-center gap-4 bg-cream px-6 text-center text-ink">
      <p className="text-[15px] font-semibold">இந்தப் பக்கம் இல்லை</p>
      <p className="text-[13px] text-muted">This page does not exist.</p>

      <div className="mt-2 flex w-full flex-col gap-2">
        <Link
          href="/"
          className="flex h-12 items-center justify-center rounded-btn bg-maroon text-[13.5px] font-bold text-[#FFF3DF]"
        >
          அழைப்பிதழ் · Invitation
        </Link>
        <Link
          href="/results"
          className="flex h-12 items-center justify-center rounded-btn border border-field-line bg-white text-[13.5px] font-bold text-ink"
        >
          வெற்றியாளர் பட்டியல் · Winner list
        </Link>
      </div>
    </main>
  );
}
