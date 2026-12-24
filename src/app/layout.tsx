import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Space_Grotesk } from "next/font/google";
import TreeBackdrop from "@/components/TreeBackdrop";
import ScrollSync from "@/components/ScrollSync";
import Hud from "@/components/Hud";
import { projects } from "@/lib/projects";
import "./globals.css";

const body = Space_Grotesk({ subsets: ["latin"], variable: "--f-body" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-serif" });

const SITE = "https://zerogrove.com";
const DESCRIPTION =
  "Zerogrove is a small team building Discord bots, apps and tools it actually wants to use: Track Birthdays, scrobbler, BDTools, ZBR and zOS.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Zerogrove | Bots, apps and tools built to be used",
    template: "%s | Zerogrove",
  },
  description: DESCRIPTION,
  applicationName: "Zerogrove",
  alternates: { canonical: "./" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "Zerogrove",
    title: "Zerogrove",
    description: DESCRIPTION,
    url: SITE,
  },
  twitter: { card: "summary", title: "Zerogrove", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#020a06", colorScheme: "dark" };

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#org`,
      name: "Zerogrove",
      alternateName: "Zerogrove",
      url: SITE,
      description: DESCRIPTION,
      sameAs: ["https://github.com/itszubariel"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      url: SITE,
      name: "Zerogrove",
      publisher: { "@id": `${SITE}/#org` },
    },
    {
      "@type": "ItemList",
      name: "Projects",
      itemListElement: projects.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE}/projects/${p.slug}`,
        name: p.name,
      })),
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${serif.variable}`}>
      <body suppressHydrationWarning>
        <TreeBackdrop />
        <ScrollSync />
        <Hud />
        <main>{children}</main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
