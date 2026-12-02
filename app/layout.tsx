import type { Metadata } from "next";
import { Bitter, Open_Sans } from "next/font/google";
import "./globals.css";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

// Self-hosted by Next.js at build time (no request to Google from the visitor's browser).
// Bitter 700 for titles, Open Sans for body text (variable font: 400 for body, bolder weights for labels and buttons).
const bitter = Bitter({ subsets: ["latin"], weight: ["700"], display: "swap", variable: "--font-bitter" });
const openSans = Open_Sans({ subsets: ["latin"], display: "swap", variable: "--font-open-sans" });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_TAGLINE,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={`${bitter.variable} ${openSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
