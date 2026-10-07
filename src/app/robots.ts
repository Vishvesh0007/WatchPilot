import { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: [
        "/admin/",
        "/api/",
        "/profile/",
        "/watchlist/",
        "/login/",
      ],
    },
    sitemap: `${brand.baseUrl}/sitemap.xml`,
  };
}
