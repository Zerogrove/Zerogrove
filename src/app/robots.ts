import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://zerogrove.com/sitemap.xml",
    host: "https://zerogrove.com",
  };
}
