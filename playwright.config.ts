import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "@playwright/test";

// Playwright forces color on subprocesses. Normalize a conflicting inherited
// NO_COLOR in this runner only so Node does not receive both flags.
if (process.env.NO_COLOR !== undefined) {
  delete process.env.NO_COLOR;
  process.env.FORCE_COLOR = "0";
}

// Next loads local dotenv files unless a variable is already set. Blank all
// service credentials for the spawned test server, including preview targets.
const serviceKeys = Object.keys(parseEnv(readFileSync(".env.example", "utf8")));
const testEnvironment = Object.fromEntries(serviceKeys.map((key) => [key, ""]));
const baseURL = "http://127.0.0.1:3101";
const localChrome =
  process.platform === "win32" &&
  existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe");

export default defineConfig({
  testDir: "./tests/e2e",
  // WebGL and streaming tests share the host GPU and CPU.
  workers: 2,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || (localChrome ? "chrome" : undefined),
  },
  webServer: {
    env: {
      ...testEnvironment,
      VERCEL: "",
      VERCEL_ENV: "",
      VERCEL_TARGET_ENV: "",
      VERCEL_URL: "",
      VERCEL_BRANCH_URL: "",
      APP_ORIGIN: baseURL,
      AI_MODE: "catalog",
      REGISTRY_ENABLED: "false",
    },
    command: "pnpm start --hostname 127.0.0.1 --port 3101",
    url: baseURL,
    reuseExistingServer: false,
  },
});
