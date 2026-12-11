import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/share/"],
      disallow: ["/api/", "/auth/", "/dashboard", "/projects", "/settings", "/project/", "/new", "/reset-password"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
