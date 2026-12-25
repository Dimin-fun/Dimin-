import type { MetadataRoute } from "next";
import { deploymentOrigin, indexable } from "@/server/security/environment";
import { discoverable } from "@/server/site";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexable()) return [];
  const origin = deploymentOrigin();
  return discoverable.map((path) => ({ url: new URL(path, origin).href }));
}
