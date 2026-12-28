"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";

/**
 * Speak a name instead of typing it.
 *
 * The phone keyboard already has a microphone on every field, but nobody
 * finds it, so this puts one where the name is being typed. It uses the
 * browser's own speech recognition - the same engine behind the keyboard
 * mic - set to Tamil, and writes what it hears into the field.
 *
 * Three honest limits, which is why this never replaces the keyboard and
 * only ever sits beside it:
 *
 *   - Names are the hardest thing for any speech engine. "Muthu" and
 *     "Muthamma" sound alike to it and it has no list of village names to
 *     check against. Whatever it hears lands in the box as ordinary text
 *     and must be read before it is sent.
 *   - It needs signal. The audio goes away and comes back as words.
 *   - Not every browser has it. Where it is missing this button does not
 *     appear at all, and the field behaves exactly as it always has.
 */

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function engine(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function MicButton({
  onHeard,
  label,
}: {
  /** Called with what was heard, trimmed. Never called with nothing. */
  onHeard: (text: string) => void;
  /** What the button is for, read out by a screen reader. */
  label?: string;
}) {
  const { t, lang } = useLang();
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const ref = useRef<Recognition | null>(null);

  // Checked after mount, never during render: the server has no window,
  // and a button that appears and vanishes on hydration is worse than one
  // that arrives a moment late.
  useEffect(() => {
    setSupported(engine() !== null);
    return () => {
      try { ref.current?.stop(); } catch { /* already stopped */ }
    };
  }, []);

  if (!supported) return null;

  function listen() {
    if (listening) {
      try { ref.current?.stop(); } catch { /* already stopped */ }
      setListening(false);
      return;
    }

    const rec = engine();
    if (!rec) return;
    ref.current = rec;

    // Tamil by default, because the names are Tamil whichever language the
    // screen is in. Indian English when they have switched the app over,
    // since an organiser reading English is likely saying names that way.
    rec.lang = lang === "en" ? "en-IN" : "ta-IN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onresult = (e) => {
      const heard = e.results?.[0]?.[0]?.transcript?.trim();
      if (heard) onHeard(heard);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  return (
    <button
      type="button"
      onClick={listen}
      aria-label={label ?? t.voice.speak}
      aria-pressed={listening}
      className={`flex min-h-tap w-[46px] flex-none items-center justify-center rounded-field border transition-colors ${
        listening
          ? "animate-pulse border-maroon bg-maroon text-white"
          : "border-field-line bg-field text-maroon"
      }`}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
      </svg>
    </button>
  );
}

/**
 * Said once per screen, above the fields, so the button is understood
 * before it is pressed. Renders nothing where speech is unavailable, so
 * it never promises something the phone cannot do.
 */
export function VoiceHint({ className = "" }: { className?: string }) {
  const { t } = useLang();
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(engine() !== null), []);
  if (!supported) return null;
  return (
    <p className={`text-[11.5px] leading-relaxed text-muted ${className}`}>{t.voice.hint}</p>
  );
}
