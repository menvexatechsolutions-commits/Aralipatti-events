/**
 * One dictionary per language. `en` is typed against `ta`, so a key added to
 * one and forgotten in the other fails the build rather than the event.
 *
 * Rule (decision D20): one language shows at a time. Never print a label in
 * Tamil and English together.
 */
export const ta = {
  app: {
    name: "அரளிப்பட்டி பொங்கல் 2027",
    place: "அரளிப்பட்டி, சிவகங்கை",
    dates: "15–16 ஜனவரி 2027",
  },
  lang: { tamil: "தமிழ்", english: "EN", label: "மொழி" },
  common: {
    back: "திரும்பு",
    save: "சேமி",
    cancel: "ரத்து",
    search: "தேடுக",
    signIn: "உள்நுழை",
    signOut: "வெளியேறு",
    approve: "ஒப்புதல் அளி",
    review: "மீளாய்வு",
    add: "சேர்",
    next: "அடுத்து",
    prev: "முந்தையது",
    submit: "சமர்ப்பி",
    done: "முடிந்தது",
    loading: "ஏற்றப்படுகிறது…",
    minus: "ஒன்று குறை",
    plus: "ஒன்று கூட்டு",
  },
  nav: {
    home: "முகப்பு",
    results: "முடிவுகள்",
    events: "போட்டிகள்",
    rangoli: "கோலம்",
    approvals: "ஒப்புதல்",
    myEvents: "என் போட்டிகள்",
    registrations: "பதிவுகள்",
    publicPage: "பொதுப் பக்கம்",
  },
  categories: {
    kids: "குழந்தைகள்",
    men: "ஆண்கள்",
    women: "பெண்கள்",
    open: "அனைவரும்",
    boys: "சிறுவர்",
    girls: "சிறுமியர்",
    under5: "5 வயதுக்குக் கீழ்",
    under10: "10 வயதுக்குக் கீழ்",
    under15: "15 வயதுக்குக் கீழ்",
    ageHelp: "5 வயதுக்குக் கீழ் = 1–4 · 10 வயதுக்குக் கீழ் = 5–9 · 15 வயதுக்குக் கீழ் = 10–15",
    adultHelp: "16 வயது மற்றும் அதற்கு மேற்பட்டவர்கள்",
  },
  shell: {
    building: "தயாராகிக் கொண்டிருக்கிறது",
    buildingBody:
      "போட்டி முடிவுகள் இங்கே வெளியிடப்படும். நிகழ்ச்சி நாளில் இந்தப் பக்கத்தைத் திறந்து வெற்றியாளர் பட்டியலைப் பார்க்கலாம்.",
    kit: "வடிவமைப்புக் கூறுகள்",
  },
};

/**
 * Key parity, not value parity: `en` must carry every key `ta` has, but the
 * strings differ. No `as const` here, or English fails to match Tamil literals.
 */
export type Dict = typeof ta;

export const en: Dict = {
  app: {
    name: "Aralipatti Pongal 2027",
    place: "Aralipatti, Sivagangai",
    dates: "15–16 January 2027",
  },
  lang: { tamil: "தமிழ்", english: "EN", label: "Language" },
  common: {
    back: "Back",
    save: "Save",
    cancel: "Cancel",
    search: "Search",
    signIn: "Sign in",
    signOut: "Sign out",
    approve: "Approve",
    review: "Review",
    add: "Add",
    next: "Next",
    prev: "Previous",
    submit: "Submit",
    done: "Done",
    loading: "Loading…",
    minus: "One less",
    plus: "One more",
  },
  nav: {
    home: "Home",
    results: "Results",
    events: "Events",
    rangoli: "Rangoli",
    approvals: "Approvals",
    myEvents: "My events",
    registrations: "Registrations",
    publicPage: "Public page",
  },
  categories: {
    kids: "Kids",
    men: "Men",
    women: "Women",
    open: "Open to all",
    boys: "Boys",
    girls: "Girls",
    under5: "Under 5",
    under10: "Under 10",
    under15: "Under 15",
    ageHelp: "Under 5 = ages 1–4 · Under 10 = 5–9 · Under 15 = 10–15",
    adultHelp: "Ages 16 and over",
  },
  shell: {
    building: "Being built",
    buildingBody:
      "Competition results will be published here. Open this page on the day to see the winner list.",
    kit: "Design components",
  },
};

export const dictionaries = { ta, en };
export type Lang = keyof typeof dictionaries;
