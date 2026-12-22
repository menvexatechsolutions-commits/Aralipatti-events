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
  auth: {
    title: "உள்நுழைவு",
    sub: "அரளிப்பட்டி பொங்கல் 2027\nபோட்டி நிர்வாகத்திற்கு மட்டும்",
    phone: "கைபேசி எண்",
    pin: "ரகசிய எண் (PIN)",
    pinHint: "6 இலக்கம்",
    go: "உள்நுழை",
    working: "உள்நுழைகிறது…",
    help: "கணக்கை நிர்வாகி உருவாக்கித் தருவார். PIN மறந்துவிட்டால் நிர்வாகியிடம் கேட்டுப் புதிதாகப் பெறலாம்.",
    roles: "இந்தப் பக்கம் இவர்களுக்கு மட்டும்:",
    organiser: "ஏற்பாட்டாளர்",
    judge: "நடுவர் குழு",
    admin: "நிர்வாகி",
    toPublic: "பொதுப் பக்கம் காண",
    errInvalid: "கைபேசி எண் அல்லது PIN தவறு.",
    errLocked: "தவறான PIN பல முறை. கணக்கு {minutes} நிமிடங்களுக்குப் பூட்டப்பட்டது.",
    errDisabled: "உங்கள் கணக்கு நிறுத்தப்பட்டுள்ளது. நிர்வாகியிடம் கேளுங்கள்.",
    errServer: "இணைப்பில் சிக்கல். மீண்டும் முயற்சிக்கவும்.",
    signedInAs: "உள்நுழைந்தவர்",
    signOut: "வெளியேறு",
  },
  home: {
    admin: "போட்டிகள், ஏற்பாட்டாளர்கள், நடுவர் குழுக்கள், முடிவுகளை அங்கீகரித்தல் — இவை அடுத்த கட்டத்தில் இங்கே வரும்.",
    organiser: "உங்களுக்கு ஒதுக்கப்பட்ட போட்டிகளும் வெற்றியாளரைப் பதிவு செய்யும் திரையும் அடுத்த கட்டத்தில் இங்கே வரும்.",
    judge: "கோலப் போட்டிக்கான வீட்டுப் பட்டியலும் மதிப்பெண் இடும் திரையும் அடுத்த கட்டத்தில் இங்கே வரும்.",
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
  auth: {
    title: "Sign in",
    sub: "Aralipatti Pongal 2027\nFor running the competitions only",
    phone: "Mobile number",
    pin: "PIN",
    pinHint: "6 digits",
    go: "Sign in",
    working: "Signing in…",
    help: "The admin creates your account. If you forget your PIN, ask the admin for a new one.",
    roles: "This page is only for:",
    organiser: "Organiser",
    judge: "Judge team",
    admin: "Admin",
    toPublic: "Go to the public page",
    errInvalid: "That mobile number or PIN is wrong.",
    errLocked: "Too many wrong PINs. The account is locked for {minutes} more minutes.",
    errDisabled: "Your account has been switched off. Please ask the admin.",
    errServer: "Something went wrong. Please try again.",
    signedInAs: "Signed in as",
    signOut: "Sign out",
  },
  home: {
    admin: "Competitions, organisers, judge teams and approving results all arrive here in the next phase.",
    organiser: "Your competitions and the winner entry screen arrive here in the next phase.",
    judge: "The rangoli house list and the scoring screen arrive here in the next phase.",
  },
};

export const dictionaries = { ta, en };
export type Lang = keyof typeof dictionaries;
