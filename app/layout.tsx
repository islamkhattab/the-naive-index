/** Hub-owned shell (docs/factory/collisions.md C6/C7). Fonts are self-hosted by next/font at build. */
import type { Metadata } from "next";
import { Anton, Inter, Permanent_Marker, Space_Mono } from "next/font/google";
import { site } from "@/config/site";
import { shareMetadata } from "@/app/share-meta";
import "./globals.css";

const anton = Anton({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-anton" });
const inter = Inter({ weight: ["400", "600"], subsets: ["latin"], display: "swap", variable: "--font-inter" });
const marker = Permanent_Marker({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-permanent-marker",
});
const mono = Space_Mono({ weight: "400", subsets: ["latin"], display: "swap", preload: false, variable: "--font-space-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.name,
  description: site.metaDescription,
  alternates: { canonical: "/" },
  verification: { google: site.googleSiteVerification },
  ...shareMetadata, // slot owned by 005 (share cards)
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${anton.variable} ${inter.variable} ${marker.variable} ${mono.variable}`}>
      <body className="cork min-h-dvh">
        <a
          href="#evidence"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-4 focus:py-3 focus:min-h-11"
        >
          Skip to the evidence
        </a>
        {children}
      </body>
    </html>
  );
}
