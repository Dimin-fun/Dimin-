import "server-only";
import { detailParams } from "./catalog/params";
import { deploymentOrigin, indexable } from "./security/environment";

export const pages = {
  "/": [
    "AI model explorer",
    "Explore open AI models, trace release history and verify local files with DIMIN.",
  ],
  "/monitor": [
    "Model monitor",
    "Follow indexed revisions, file evidence and catalog synchronization.",
  ],
  "/library": [
    "Model library",
    "Browse model publishers, licenses, revisions and file fingerprints.",
  ],
  "/verify": [
    "File verification",
    "Compute a SHA-256 digest in your browser and compare it with a trusted reference.",
  ],
  "/docs": [
    "Docs",
    "Learn how to read model sources, revisions, manifests and verification results.",
  ],
  "/docs/brand": [
    "Brand guide",
    "Explore the DIMIN botanical mark, typography, colour palette and contrast tools.",
  ],
  "/privacy": [
    "Privacy",
    "Understand how DIMIN handles local files, research drafts and provider requests.",
  ],
  "/workspace": [
    "Research workspace",
    "Ask the catalog interpreter about public model evidence and compare releases.",
  ],
  "/status": ["Status", "Check DIMIN service and catalog availability."],
} as const;
type Path = keyof typeof pages;
export const discoverable = (Object.keys(pages) as Path[]).filter(
  (path) => path !== "/workspace" && path !== "/status",
);
const image = {
  url: "/brand/square.png",
  width: 2048,
  height: 2048,
  type: "image/png",
  alt: "DIMIN green sprout on cream",
};
export function pageMetadata(
  path: Path,
  detail?: string,
  query: Record<string, string | string[] | undefined> = {},
) {
  const [title, description] = detail
    ? [
        "Release details",
        "Inspect a model release, publisher evidence and file integrity references.",
      ]
    : pages[path];
  const canonical = new URL(
    detail ? "/library/" + encodeURIComponent(detail) : path,
    deploymentOrigin(),
  );
  // Public release identity must survive a share. Never forward comparison,
  // pagination, search or draft state to social crawlers.
  if (detail) {
    if (query.source === "publisher") canonical.searchParams.set("source", "publisher");
    const version = detailParams.shape.version.safeParse(query.version);
    if (version.success && version.data) canonical.searchParams.set("version", version.data);
  }
  const url = canonical.href;
  const socialTitle = path === "/" ? "DIMIN — AI model explorer" : title + " · DIMIN";
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index: indexable() && !detail && discoverable.some((entry) => entry === path),
      follow: true,
    },
    openGraph: {
      type: "website" as const,
      siteName: "DIMIN",
      title: socialTitle,
      description,
      url,
      images: [image],
    },
    twitter: { card: "summary" as const, title: socialTitle, description, images: [image] },
  };
}
