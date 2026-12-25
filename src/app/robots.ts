import type { MetadataRoute } from "next";
import { deploymentOrigin, indexable } from "@/server/security/environment";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (!indexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", deploymentOrigin()).href,
  };
}
