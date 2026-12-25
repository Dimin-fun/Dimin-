import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import a11y from "eslint-plugin-jsx-a11y";

export default defineConfig([
  ...next,
  ...typescript,
  { files: ["src/**/*.{js,jsx,tsx}"], rules: a11y.flatConfigs.recommended.rules },
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "brief/**",
  ]),
]);
