import type { SVGProps } from "react";

/**
 * The home-screen icon set.
 *
 * One stroke weight, one grid, one corner radius, so nine tiles read as
 * one family. They carry meaning for people who do not read a screen
 * word by word, which on the day is most of the people holding a phone.
 */

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 22, children, ...rest }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconWarn = (p: P) => (
  <Svg {...p}>
    <path d="M10.3 3.9 2.6 17.2A1.9 1.9 0 0 0 4.3 20h15.4a1.9 1.9 0 0 0 1.7-2.8L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" />
    <path d="M12 8.5v5" />
    <circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none" />
  </Svg>
);

/** A kolam bloom, for the rangoli competition. */
export const IconKolam = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
    <path d="M12 3.6q6.8 5 0 11.4T12 3.6Z" />
    <path d="M20.4 12q-5 6.8-11.4 0T20.4 12Z" />
  </Svg>
);

export const IconTrophy = (p: P) => (
  <Svg {...p}>
    <path d="M8 4h8v4.2a4 4 0 0 1-8 0V4Z" />
    <path d="M16 5h3v1.9a3 3 0 0 1-3 3M8 5H5v1.9a3 3 0 0 0 3 3" />
    <path d="M12 12.4V16M9 20h6M10.2 16h3.6" />
  </Svg>
);

export const IconPeople = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19a6 6 0 0 1 12 0" />
    <circle cx="17.6" cy="9.6" r="2.3" />
    <path d="M16.2 19a5.5 5.5 0 0 1 5.3-4.9" />
  </Svg>
);

export const IconHouse = (p: P) => (
  <Svg {...p}>
    <path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z" />
    <path d="M9.6 20v-5.4h4.8V20" />
  </Svg>
);

export const IconPersonAsking = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="8" r="3.4" />
    <path d="M4 20a7 7 0 0 1 14 0" />
    <path d="M17.6 5.4 19 6.8 22 3.8" />
  </Svg>
);

export const IconGift = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="8.4" width="18" height="11.6" rx="2" />
    <path d="M3 12.6h18M12 8.4V20" />
    <path d="M12 8.4S9 3.4 6.8 5.4s1.8 3 5.2 3 7.4-1 5.2-3S12 8.4 12 8.4" />
  </Svg>
);

export const IconQr = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.4" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.4" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.4" />
    <path d="M14 14h3v3h-3zM19.8 14v6.2M14.2 20.2h2.4" />
  </Svg>
);

export const IconPrint = (p: P) => (
  <Svg {...p}>
    <path d="M7 8.4V3.6h10v4.8" />
    <rect x="4" y="8.4" width="16" height="7" rx="1.6" />
    <path d="M7 15.4h10v5H7z" />
  </Svg>
);

/** A scorecard: the judge's one job. */
export const IconMarks = (p: P) => (
  <Svg {...p}>
    <rect x="4.2" y="3.4" width="15.6" height="17.2" rx="2.2" />
    <path d="M8.4 8.6h7.2M8.4 12.4h7.2M8.4 16.2h4.2" />
  </Svg>
);

export const IconCheck = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="m8.4 12.2 2.5 2.5 4.7-5" />
  </Svg>
);

export const IconClock = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M12 7.4V12l3 1.8" />
  </Svg>
);

/** A clipboard with a pen: entering winners. */
export const IconEnter = (p: P) => (
  <Svg {...p}>
    <path d="M9 4.4H6.6a1.8 1.8 0 0 0-1.8 1.8v13.2a1.8 1.8 0 0 0 1.8 1.8h10.8a1.8 1.8 0 0 0 1.8-1.8v-6" />
    <rect x="9" y="2.6" width="6" height="3.6" rx="1.2" />
    <path d="m14.6 14.4 5.6-5.6a1.7 1.7 0 0 0-2.4-2.4l-5.6 5.6-.6 3Z" />
  </Svg>
);

/** Two shirts side by side: team registration. */
export const IconTeam = (p: P) => (
  <Svg {...p}>
    <path d="M8.5 3.6 6 5v3l1.6.6V20h7.8V8.6L17 8V5l-2.5-1.4a2.6 2.6 0 0 1-6 0Z" />
  </Svg>
);

export const IconHome = (p: P) => (
  <Svg {...p}>
    <path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z" />
  </Svg>
);

export const IconList = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </Svg>
);

export const IconPerson = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </Svg>
);

export const IconSignOut = (p: P) => (
  <Svg {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Svg>
);

export const IconArrow = (p: P) => (
  <Svg {...p} strokeWidth="2.3">
    <path d="M5 12h13M13 6l6 6-6 6" />
  </Svg>
);
