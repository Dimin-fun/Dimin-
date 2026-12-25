import { defineConfig } from "vitest/config";
import base from "./vitest.config.ts";
export default defineConfig({
  resolve: base.resolve,
  test: {
    environment: "node",
    include: ["tests/integration/registry.test.ts"],
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
