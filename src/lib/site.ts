export const SITE = "https://zerogrove.com";

export const LOGO = { url: `${SITE}/logo.png`, width: 512, height: 512, alt: "Zerogrove logo" };

export function embed(title: string, description: string, path = "") {
  return {
    openGraph: {
      type: "website" as const,
      siteName: "Zerogrove",
      locale: "en_US",
      title,
      description,
      url: `${SITE}${path}`,
      images: [LOGO],
    },
    twitter: { card: "summary" as const, title, description, images: [LOGO] },
  };
}
