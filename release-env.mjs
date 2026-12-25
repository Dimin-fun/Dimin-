// Vercel injects public mirrors for Next. DIMIN consumes only server variables.
const mirrors = new Set(
  [
    "ENV",
    "TARGET_ENV",
    "URL",
    "BRANCH_URL",
    "PROJECT_PRODUCTION_URL",
    "HASH_SALT",
    "GIT_PROVIDER",
    "GIT_REPO_SLUG",
    "GIT_REPO_OWNER",
    "GIT_REPO_ID",
    "GIT_COMMIT_REF",
    "GIT_COMMIT_SHA",
    "GIT_COMMIT_MESSAGE",
    "GIT_COMMIT_AUTHOR_LOGIN",
    "GIT_COMMIT_AUTHOR_NAME",
    "GIT_PULL_REQUEST_ID",
  ].map((suffix) => "NEXT_PUBLIC_VERCEL_" + suffix),
);
/** @param {Record<string,string|undefined>} env */
export function checkBuildEnvironment(env) {
  for (const key of Object.keys(env)) {
    if (!key.startsWith("NEXT_PUBLIC_") || !env[key]) continue;
    if (
      env.VERCEL !== "1" ||
      !mirrors.has(key) ||
      env[key] !== env[key.slice("NEXT_PUBLIC_".length)]
    )
      throw new Error(
        "Public application environment variables are not allowed in DIMIN builds.",
      );
    delete env[key];
  }
  if (!env.VERCEL && !env.VERCEL_ENV && !env.VERCEL_TARGET_ENV) {
    // Operator CLIs run separately and never import the Next config.
    delete env.DATABASE_URL_UNPOOLED;
    delete env.IMPORT_DATABASE_URL;
    return;
  }
  if (env.VERCEL_TARGET_ENV && env.VERCEL_TARGET_ENV !== env.VERCEL_ENV)
    throw new Error("Use separate matching Preview and Production scopes.");
  if (env.VERCEL || env.VERCEL_ENV) {
    const preview = env.VERCEL_ENV === "preview";
    if (
      env.DATABASE_URL_UNPOOLED ||
      env.IMPORT_DATABASE_URL ||
      (preview && (env.DATABASE_URL || env.ANTHROPIC_API_KEY || env.RPC_URL)) ||
      (!preview && env.PREVIEW_DATABASE_URL)
    )
      throw new Error("Remove privileged or incorrectly scoped deployment credentials.");
    if (env.VERCEL_ENV === "production") {
      const origin = URL.parse(env.APP_ORIGIN ?? "");
      if (
        !origin ||
        origin.protocol !== "https:" ||
        origin.origin !== env.APP_ORIGIN ||
        ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
      )
        throw new Error("Configure the exact public HTTPS APP_ORIGIN before building.");
    }
  }
}
