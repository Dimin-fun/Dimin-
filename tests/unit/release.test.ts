import { afterEach, it, expect, vi } from "vitest";
import { checkBuildEnvironment } from "../../release-env.mjs";
import { connection, releaseTarget } from "../../src/server/db/config";
import { originAllowed } from "../../src/server/security/rate";
import { getSiteOrigin } from "../../src/server/security/environment";
import { pageMetadata } from "../../src/server/site";
import sitemap from "../../src/app/sitemap";
import robots from "../../src/app/robots";

const preview = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_URL: "dimin-check.vercel.app",
  VERCEL_BRANCH_URL: "dimin-branch.vercel.app",
};
const prod = { VERCEL: "1", VERCEL_ENV: "production", APP_ORIGIN: "https://dimin.example" };
const host = "ep-test.us-east-2.aws.neon.tech";
const pool = host.replace("ep-test", "ep-test-pooler");
const connect = (name: string) =>
  "postgresql://dimin_runtime:test@" + pool + "/" + name + "?sslmode=require";
afterEach(() => vi.unstubAllEnvs());

it("requires separate preview credentials and rejects crossed targets", () => {
  const env = { ...preview, PREVIEW_DATABASE_URL: connect("dimin_preview") };
  expect(connection("runtime", env).hostname).toBe(pool);
  for (const unsafe of [
    { ...env, VERCEL_TARGET_ENV: "custom" },
    { ...env, DATABASE_URL: connect("dimin_prod") },
    { ...env, PREVIEW_DATABASE_URL: connect("dimin_prod") },
    { ...prod, PREVIEW_DATABASE_URL: connect("dimin_preview") },
    { ...prod, DATABASE_URL: connect("dimin_preview") },
    { PREVIEW_DATABASE_URL: connect("dimin_preview") },
  ])
    expect(() => connection("runtime", unsafe)).toThrow();
  for (const role of ["importer", "migration"] as const)
    expect(() => connection(role, env)).toThrow();
});
it("requires explicit direct host, target and approval outside hosted runtimes", () => {
  const env = {
    DATABASE_URL_UNPOOLED:
      "postgresql://dimin_migrator:test@" + host + "/dimin_prod?sslmode=require",
  };
  const args = ["production", host, "--apply"];
  expect(releaseTarget(args, env).pathname).toBe("/dimin_prod");
  const branch = {
    DATABASE_URL_UNPOOLED: env.DATABASE_URL_UNPOOLED.replace("dimin_prod", "dimin_preview"),
  };
  expect(releaseTarget(["preview", host, "--apply"], branch).pathname).toBe("/dimin_preview");
  for (const invalid of [
    [],
    args.slice(0, 2),
    ["production", pool, "--apply"],
    ["preview", host, "--apply"],
  ])
    expect(() => releaseTarget(invalid, env)).toThrow();
  for (const wrong of [
    { ...env, VERCEL: "1" },
    { ...env, DATABASE_URL: "present" },
    { DATABASE_URL_UNPOOLED: env.DATABASE_URL_UNPOOLED.replace(host, pool) },
  ])
    expect(() => releaseTarget(args, wrong)).toThrow();
});
it("pins preview requests to platform origins even when an origin was inherited", () => {
  const env = { ...preview, APP_ORIGIN: prod.APP_ORIGIN };
  const permits = (origin: string) =>
    originAllowed(
      new Request("https://dimin-check.vercel.app/api/chat", {
        method: "POST",
        headers: { origin },
      }),
      env,
    );
  expect(permits("https://dimin-check.vercel.app")).toBe(true);
  expect(permits("https://dimin-branch.vercel.app")).toBe(true);
  expect(permits(prod.APP_ORIGIN)).toBe(false);
  expect(permits("https://unrelated.vercel.app")).toBe(false);
  expect(() => getSiteOrigin({ ...prod, APP_ORIGIN: "http://localhost:3000" })).toThrow();
});
it("publishes only public canonical pages on the production origin", () => {
  vi.stubEnv("VERCEL_TARGET_ENV", undefined);
  for (const [name, value] of Object.entries(prod)) vi.stubEnv(name, value);
  expect(sitemap()).toHaveLength(7);
  expect(sitemap().every(({ url }) => url.startsWith(prod.APP_ORIGIN + "/"))).toBe(true);
  expect(robots().sitemap).toBe(prod.APP_ORIGIN + "/sitemap.xml");
  expect(pageMetadata("/docs").robots.index).toBe(true);
  expect(pageMetadata("/workspace").robots.index).toBe(false);
  expect(pageMetadata("/library", "test-model").robots.index).toBe(false);
  for (const [name, value] of Object.entries(preview)) vi.stubEnv(name, value);
  expect(sitemap()).toEqual([]);
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  expect(pageMetadata("/docs").robots.index).toBe(false);
  expect(pageMetadata("/docs").alternates.canonical).toBe(
    "https://dimin-check.vercel.app/docs",
  );
});
it("strips verified platform mirrors and refuses public application keys or privileged deployment secrets", () => {
  const valid = { ...prod, NEXT_PUBLIC_VERCEL_ENV: "production" };
  checkBuildEnvironment(valid);
  expect(valid.NEXT_PUBLIC_VERCEL_ENV).toBeUndefined();
  const newer = {
    ...prod,
    VERCEL_DEPLOYMENT_ID: "dpl_1",
    NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID: "dpl_1",
  };
  checkBuildEnvironment(newer);
  expect(newer.NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID).toBeUndefined();
  expect(() => checkBuildEnvironment({ ...prod, NEXT_PUBLIC_API_KEY: "x" })).toThrow(
    "NEXT_PUBLIC_API_KEY",
  );
  for (const bad of [
    { ...prod, NEXT_PUBLIC_VERCEL_ENV: "other" },
    { ...prod, NEXT_PUBLIC_DATABASE_URL: "unsafe" },
    { ...prod, NEXT_PUBLIC_VERCEL_SECRET: "unsafe" },
    { ...preview, DATABASE_URL: "crossed" },
    { ...prod, DATABASE_URL_UNPOOLED: "privileged" },
    { ...prod, APP_ORIGIN: "" },
    { ...prod, APP_ORIGIN: "https://localhost" },
    { ...prod, APP_ORIGIN: "https://dimin.example/path" },
    { ...prod, VERCEL_TARGET_ENV: "preview" },
  ])
    expect(() => checkBuildEnvironment(bad)).toThrow();
});

it("keeps release identities while excluding bad revisions and unrelated query values", () => {
  const base = pageMetadata("/library", "sample").alternates.canonical;
  expect(
    pageMetadata("/library", "sample", {
      source: "publisher",
      version: "invalid",
      draft: "private",
    }).alternates.canonical,
  ).toBe(base + "?source=publisher");
  const version = "ee9b77c9-90aa-429b-8993-97f07d20c713";
  expect(
    pageMetadata("/library", "sample", { source: "index", version, cursor: "20" }).alternates
      .canonical,
  ).toBe(base + "?version=" + version);
});

it("removes legacy operator credentials from the local Next environment only", () => {
  const env = {
    DATABASE_URL: "runtime",
    DATABASE_URL_UNPOOLED: "migration",
    IMPORT_DATABASE_URL: "import",
  };
  checkBuildEnvironment(env);
  expect(env).toEqual({ DATABASE_URL: "runtime" });
  const post = new Request(prod.APP_ORIGIN + "/api/chat", {
    method: "POST",
    headers: { origin: prod.APP_ORIGIN },
  });
  expect(originAllowed(post, { ...prod, VERCEL_TARGET_ENV: "preview" })).toBe(false);
});
