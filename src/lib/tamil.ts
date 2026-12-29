/**
 * Spelling a Latin-typed name in Tamil letters.
 *
 * Not translation. "Meenal" means nothing in Tamil; it only has a Tamil
 * spelling, and there is more than one - மீனல், மீனா, மீனாள் - because
 * Latin letters do not carry the differences Tamil writes down. ல ள ழ
 * are all "l". ன ந ண are all "n". ர and ற are both "r". Vowel length
 * is usually left out altogether: nobody types "Meenaal".
 *
 * So this guesses, and the guess is always shown to a person before it
 * is kept. It is never written to a name on its own. What it buys is a
 * judge at a gate tapping once instead of switching keyboards.
 *
 * The rules are the ones Tamil typists already use (the scheme behind
 * Azhagi and the phonetic keyboards): th for த, zh for ழ, doubled
 * letters for the hard ones.
 */

/** [standing letter, the mark it leaves on a consonant] */
const VOWELS: Record<string, [string, string]> = {
  a: ["அ", ""],
  aa: ["ஆ", "ா"],
  i: ["இ", "ி"],
  ii: ["ஈ", "ீ"],
  ee: ["ஈ", "ீ"],
  u: ["உ", "ு"],
  uu: ["ஊ", "ூ"],
  oo: ["ஊ", "ூ"],
  e: ["எ", "ெ"],
  ae: ["ஏ", "ே"],
  ai: ["ஐ", "ை"],
  o: ["ஒ", "ொ"],
  oa: ["ஓ", "ோ"],
  au: ["ஔ", "ௌ"],
};

/**
 * Tamil writes one letter where English writes two: க is both k and g,
 * ப is both p and b. Which sound it takes is decided by where it sits
 * in the word, and a reader knows without being told.
 */
const CONSONANTS: Record<string, string> = {
  ksh: "க்ஷ",
  zh: "ழ",
  ng: "ங",
  nj: "ஞ",
  ch: "ச",
  sh: "ஷ",
  th: "த",
  dh: "த",
  kh: "க",
  gh: "க",
  ph: "ப",
  bh: "ப",
  k: "க",
  g: "க",
  q: "க",
  c: "ச",
  s: "ச",
  j: "ஜ",
  t: "ட",
  d: "ட",
  n: "ன",
  p: "ப",
  b: "ப",
  f: "ப",
  m: "ம",
  y: "ய",
  r: "ர",
  l: "ல",
  v: "வ",
  w: "வ",
  h: "ஹ",
  x: "க்ஸ",
  z: "ஸ",
};

const VOWEL_KEYS = Object.keys(VOWELS).sort((a, b) => b.length - a.length);
const CONS_KEYS = Object.keys(CONSONANTS).sort((a, b) => b.length - a.length);

function longest(keys: string[], s: string, i: number): string | null {
  for (const k of keys) if (s.startsWith(k, i)) return k;
  return null;
}

/** True when there is nothing here for this to work on. */
export function looksTamil(s: string): boolean {
  return /[\u0B80-\u0BFF]/.test(s);
}

export function hasLatinLetters(s: string): boolean {
  return /[A-Za-z]/.test(s);
}

/**
 * The guess. Empty string when there is nothing to guess from.
 */
/** Doubled letters that Tamil writes with a particular pair. */
const DOUBLES: Record<string, string> = {
  nn: "\u0BA3\u0BCD\u0BA3",
  ll: "\u0BB2\u0BCD\u0BB2",
  tt: "\u0B9F\u0BCD\u0B9F",
  dd: "\u0B9F\u0BCD\u0B9F",
  pp: "\u0BAA\u0BCD\u0BAA",
  bb: "\u0BAA\u0BCD\u0BAA",
  kk: "\u0B95\u0BCD\u0B95",
  gg: "\u0B95\u0BCD\u0B95",
  mm: "\u0BAE\u0BCD\u0BAE",
  rr: "\u0BB1\u0BCD\u0BB1",
  yy: "\u0BAF\u0BCD\u0BAF",
  vv: "\u0BB5\u0BCD\u0BB5",
  ss: "\u0B9A\u0BCD\u0B9A",
  cc: "\u0B9A\u0BCD\u0B9A",
};
const DOUBLE_KEYS = Object.keys(DOUBLES);

const CLOSERS: Record<string, string> = {
  // n before one of these is the n of that group, not the plain one.
  t: "\u0BA8\u0BCD\u0BA4",   // nd, nt -> ntha
  d: "\u0BA8\u0BCD\u0BA4",
  th: "\u0BA8\u0BCD\u0BA4",
  dh: "\u0BA8\u0BCD\u0BA4",
};

function isVowelAt(s: string, i: number): boolean {
  return longest(VOWEL_KEYS, s, i) !== null;
}

/**
 * The guess. Empty string when there is nothing to guess from.
 */
export function toTamil(input: string): string {
  const s = input.toLowerCase();
  if (!hasLatinLetters(s)) return "";

  let out = "";
  let i = 0;
  // A word's first letter is read differently: \u0BA8 starts words, \u0BA9 sits
  // inside them, and no Tamil word begins with \u0BB1 or \u0BB4 either.
  let atWordStart = true;

  const endOfWord = (at: number) => at >= s.length || !/[a-z]/.test(s[at]);

  while (i < s.length) {
    const ch = s[i];

    if (!/[a-z]/.test(ch)) {
      out += ch;
      atWordStart = !/['\u2019]/.test(ch);
      i += 1;
      continue;
    }

    // ---- a doubled letter, written as a pair -----------------------
    const dbl = DOUBLE_KEYS.find((k) => s.startsWith(k, i));
    if (dbl && isVowelAt(s, i + 2)) {
      i += 2;
      const vowel = longest(VOWEL_KEYS, s, i)!;
      i += vowel.length;
      out += DOUBLES[dbl] + vowelSign(vowel, s, i);
      atWordStart = false;
      continue;
    }

    // ---- n leaning on the letter after it --------------------------
    if (ch === "n" && !atWordStart) {
      const after = longest(CONS_KEYS, s, i + 1);
      if (after && CLOSERS[after]) {
        i += 1 + after.length;
        const vowel = longest(VOWEL_KEYS, s, i);
        if (vowel) {
          i += vowel.length;
          out += CLOSERS[after] + vowelSign(vowel, s, i);
        } else {
          out += CLOSERS[after] + "\u0BCD";
        }
        continue;
      }
    }

    // ---- ng and nj carry their own hard letter ---------------------
    if ((s.startsWith("ng", i) || s.startsWith("nj", i)) && isVowelAt(s, i + 2)) {
      const pair = s.startsWith("ng", i) ? "\u0B99\u0BCD\u0B95" : "\u0B9E\u0BCD\u0B9A";
      i += 2;
      const vowel = longest(VOWEL_KEYS, s, i)!;
      i += vowel.length;
      out += pair + vowelSign(vowel, s, i);
      atWordStart = false;
      continue;
    }

    const cons = longest(CONS_KEYS, s, i);
    if (cons) {
      i += cons.length;
      let letter = CONSONANTS[cons];
      if (cons === "n" && atWordStart) letter = "\u0BA8";
      // Devi is \u0BA4\u0BC7\u0BB5\u0BBF and Tamilselvi is \u0BA4\u0BAE\u0BBF\u0BB4\u0BCD\u0B9A\u0BC6\u0BB2\u0BCD\u0BB5\u0BBF: a name starting
      // on this sound takes the soft letter, never the hard one.
      if ((cons === "d" || cons === "t") && atWordStart) letter = "\u0BA4";

      const vowel = longest(VOWEL_KEYS, s, i);
      if (vowel) {
        i += vowel.length;
        out += letter + vowelSign(vowel, s, i);
      } else {
        out += letter + "\u0BCD";
      }
      atWordStart = false;
      continue;
    }

    const vowel = longest(VOWEL_KEYS, s, i);
    if (vowel) {
      i += vowel.length;
      const long = lengthen(vowel, s, i);
      out += VOWELS[long][0];
      atWordStart = false;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;

  /**
   * Nobody types the long vowels. "Devi" is \u0BA4\u0BC7\u0BB5\u0BBF and "Selvam" is
   * \u0B9A\u0BC6\u0BB2\u0BCD\u0BB5\u0BAE\u0BCD, and the only thing telling them apart is what comes
   * after: a vowel sound two letters on means the first one is long.
   * A name ending in "a" is long nearly always - Saroja, Bala, Ramya.
   */
  function lengthen(vowel: string, src: string, at: number): string {
    if (vowel === "a" && endOfWord(at)) return "aa";
    if (vowel !== "e" && vowel !== "o") return vowel;
    const nextCons = longest(CONS_KEYS, src, at);
    if (!nextCons) return vowel;
    return isVowelAt(src, at + nextCons.length) ? (vowel === "e" ? "ae" : "oa") : vowel;
  }

  function vowelSign(vowel: string, src: string, at: number): string {
    return VOWELS[lengthen(vowel, src, at)][1];
  }
}

/**
 * Which spelling of a name to show.
 *
 * The Tamil page prefers the Tamil one and falls back to what was
 * typed, so a house nobody got round to is still a house with a name
 * on it. The English page shows what was typed - including when that
 * is Tamil, because a name written in Tamil is still that person's
 * name and there is nothing to fall back to. (D109)
 */
export function pickName(lang: string, typed: string, tamil?: string | null): string {
  return lang === "ta" && tamil ? tamil : typed;
}
