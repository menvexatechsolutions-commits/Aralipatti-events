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

export const metadata: Metadata = {
  title: "அரளிப்பட்டி பொங்கல் 2027",
  description:
    "Aralipatti Pongal 2027 — competition results, rangoli judging and the public winner list.",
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
