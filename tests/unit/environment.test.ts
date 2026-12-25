import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { describe, expect, it } from "vitest";
import { parseOrigin, readFeature, readModes } from "../../src/server/security/schemas";

describe("configuration boundaries", () => {
  it("uses safe defaults with the exact blank template", () => {
    const env = parseEnv(readFileSync(".env.example", "utf8"));
    expect(Object.keys(env).sort()).toEqual(
      [
        "DATABASE_URL",
        "PREVIEW_DATABASE_URL",
        "DATABASE_URL_UNPOOLED",
        "IMPORT_DATABASE_URL",
        "APP_ORIGIN",
        "AI_MODE",
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_MODEL",
        "AI_DAILY_BUDGET_CENTS",
        "RATE_LIMIT_SECRET",
        "OLLAMA_BASE_URL",
        "OLLAMA_MODEL",
        "REGISTRY_ENABLED",
        "RPC_URL",
        "EXPECTED_CHAIN_ID",
        "REGISTRY_ADDRESS",
        "REGISTRY_PUBLISHER",
        "REGISTRY_CODE_HASH",
        "REGISTRY_PUBLISHER_NAME",
        "REGISTRY_CONFIRMATIONS",
      ].sort(),
    );
    expect(
      Object.entries(env).every(
        ([key, value]) => value === "" && !key.startsWith("NEXT_PUBLIC_"),
      ),
    ).toBe(true);
    expect(readModes(env)).toEqual({ ai: "catalog", registry: false });
    expect(parseOrigin(env.APP_ORIGIN)).toBeUndefined();
  });
  it("validates only selected services and keeps migration access separate", () => {
    const env = {
      DATABASE_URL: "postgresql://localhost/test",
      ANTHROPIC_API_KEY: "private-value",
    };
    expect(readFeature("database", env)).toEqual({ DATABASE_URL: env.DATABASE_URL });
    expect(() => readFeature("migration", env)).toThrow(/^Invalid migration configuration$/);
    expect(() => readFeature("claude", env)).toThrow(/^Invalid claude configuration$/);
    expect(() => readFeature("registry", env)).toThrow(/^Invalid registry configuration$/);
    expect(() => readModes({ AI_MODE: "unknown" })).toThrow();
    expect(() => readModes({ REGISTRY_ENABLED: "maybe" })).toThrow();
  });
  it("keeps Ollama local", () => {
    const env = {
      OLLAMA_BASE_URL: "http://127.0.0.1:11434",
      OLLAMA_MODEL: "test",
      NODE_ENV: "development",
    };
    expect(readFeature("ollama", env).OLLAMA_MODEL).toBe("test");
    expect(() => readFeature("ollama", { ...env, VERCEL: "1" })).toThrow();
    expect(() =>
      readFeature("ollama", { ...env, OLLAMA_BASE_URL: "https://example.org" }),
    ).toThrow();
  });
  it.each(["postgres:bad", "postgres://", "postgresql:///db", "https://localhost/db"])(
    "rejects malformed database URL %s for each role",
    (value) => {
      expect(() => readFeature("database", { DATABASE_URL: value })).toThrow(
        /^Invalid database configuration$/,
      );
      expect(() => readFeature("migration", { DATABASE_URL_UNPOOLED: value })).toThrow(
        /^Invalid migration configuration$/,
      );
      expect(() => readFeature("importer", { IMPORT_DATABASE_URL: value })).toThrow(
        /^Invalid importer configuration$/,
      );
    },
  );
  it("validates registry references and normalizes the chain ID without returning other keys", () => {
    const registry = {
      RPC_URL: "https://example.org/rpc",
      EXPECTED_CHAIN_ID: "1",
      REGISTRY_ADDRESS: "0x" + "12".repeat(20),
      REGISTRY_PUBLISHER: "0x" + "34".repeat(20),
      REGISTRY_CODE_HASH: "0x" + "56".repeat(32),
    };
    expect(readFeature("registry", { ...registry, UNRELATED: "private" })).toEqual({
      ...registry,
      EXPECTED_CHAIN_ID: 1,
    });
    for (const invalid of [
      { RPC_URL: "https:rpc" },
      { RPC_URL: "http://example.org" },
      { RPC_URL: "https://user:password@example.org" },
      { EXPECTED_CHAIN_ID: "0" },
      { EXPECTED_CHAIN_ID: "9007199254740992" },
      { REGISTRY_CODE_HASH: "0x12" },
    ])
      expect(() => readFeature("registry", { ...registry, ...invalid })).toThrow(
        /^Invalid registry configuration$/,
      );
  });
  it("requires an explicit positive budget for paid use", () => {
    const settings = {
      ANTHROPIC_API_KEY: "test",
      ANTHROPIC_MODEL: "test",
      AI_DAILY_BUDGET_CENTS: "10",
      RATE_LIMIT_SECRET: "x".repeat(32),
    };
    expect(readFeature("claude", settings).AI_DAILY_BUDGET_CENTS).toBe(10);
    for (const budget of ["", "0", "-1", "1.1", "2e1"]) {
      expect(() =>
        readFeature("claude", { ...settings, AI_DAILY_BUDGET_CENTS: budget }),
      ).toThrow(/^Invalid claude configuration$/);
    }
  });
  it("accepts localhost and HTTPS origins", () => {
    expect(parseOrigin("http://localhost:3000")?.port).toBe("3000");
    expect(parseOrigin("https://example.org")?.hostname).toBe("example.org");
  });
  it.each([
    "http://example.org",
    "https://example.org/",
    "https://example.org/path",
    "https://user:secret@example.org",
    "invalid",
  ])("rejects origin %s", (value) => {
    expect(() => parseOrigin(value)).toThrow(/^APP_ORIGIN/);
  });
});
