import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Tamil } from "next/font/google";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import "./globals.css";

const latin = Inter({
  subsets: ["latin"],
  variable: "--font-latin",
  display: "swap",
});

const tamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tamil",
  display: "swap",
});

// A link pasted into WhatsApp shows this card. It is the first thing a
// relative outside the village sees of the invitation, so it says what the
// event is and when, not just a domain name.
const TITLE = "அரளிப்பட்டி பொங்கல் விழா 2027";
const DESC =
  "15 & 16 ஜனவரி 2027 — கோலப் போட்டி, குழந்தைகள் போட்டிகள், விளையாட்டுகள். " +
  "வெற்றியாளர் பட்டியல் இங்கே. · Aralipatti Pongal 2027, 15 & 16 January. Winner list here.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  openGraph: {
    title: TITLE,
    description: DESC,
    type: "website",
    locale: "ta_IN",
    alternateLocale: "en_IN",
  },
  // The results page must not be cached or indexed stale by a crawler;
  // and nothing behind sign-in should be indexed at all.
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#7E1F1C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta" className={`${latin.variable} ${tamil.variable}`}>
      <body className="font-tamil antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
