import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Space_Grotesk } from "next/font/google";
import Stage from "@/components/Stage";
import { projects } from "@/lib/projects";
import { embed, LOGO, SITE } from "@/lib/site";
import "./globals.css";

const body = Space_Grotesk({ subsets: ["latin"], variable: "--f-body" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-serif" });

const DESCRIPTION =
  "Zerogrove is an independent company making bots, apps and tools built to be used. Every project is a branch of the same tree.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Zerogrove | Bots, apps and tools built to be used",
    template: "%s | Zerogrove",
  },
  description: DESCRIPTION,
  applicationName: "Zerogrove",
  alternates: { canonical: "./" },
  authors: [{ name: "Zerogrove", url: SITE }],
  robots: { index: true, follow: true, "max-image-preview": "large" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  ...embed("Zerogrove", DESCRIPTION),
};

export const viewport: Viewport = { themeColor: "#5fe0a0", colorScheme: "dark" };

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#org`,
      name: "Zerogrove",
      url: SITE,
      logo: LOGO.url,
      description: DESCRIPTION,
      sameAs: ["https://github.com/Zerogrove"],
      founder: { "@type": "Person", "@id": "https://zubs.me/#person", name: "Zubariel", url: "https://zubs.me" },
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
        <Stage />
        <main>{children}</main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
