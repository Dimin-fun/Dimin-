import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { colours } from "../../src/config/brand";
import { contrast, bodyContrastLabel } from "../../src/lib/contrast";

it.each([
  ["favicon", 180, 2, "87fcb70370a333899099d82e8da5228c2ff2c3c3dd02d72fbcd45cf445554d6f"],
  ["mark", 2048, 6, "95f1585c3e2e4b0e61993a35650d63fea9b0b59a442cccf17d8d0ed949370950"],
  ["square", 2048, 2, "a2617c56686d0e1f085e7cb5eac0190a8e873828c6011d895882fb384cb1d94a"],
] as const)(
  "keeps original %s bytes, dimensions and PNG colour type",
  (asset, width, type, digest) => {
    const bytes = readFileSync("public/brand/" + asset + ".png");
    expect(bytes.readUInt32BE(16)).toBe(width);
    expect(bytes.readUInt32BE(20)).toBe(width);
    expect(bytes[25]).toBe(type);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(digest);
  },
);

it("keeps documented colour values in sync with the CSS palette", () => {
  const css = readFileSync("src/styles/tokens.css", "utf8").toUpperCase();
  for (const { token, hex } of colours)
    expect(css).toContain("--" + token.toUpperCase() + ": " + hex + ";");
});
it("checks contrast using linearized sRGB values", () => {
  expect(contrast("#000000", "#ffffff")).toBe(21);
  expect(contrast("#F9F6E6", "#284E2E")).toBeCloseTo(8.72, 2);
  expect(contrast("#506451", "#F9F6E6")).toBeGreaterThan(4.5);
  expect(contrast("#284E2E", "#284E2E")).toBe(1);
  expect(contrast("broken", "#000000")).toBeNull();
});

it("does not display a failing pair as 4.50 after rounding", () => {
  const result = contrast("#777773", "#ffffff")!;
  expect(result).toBeLessThan(4.5);
  expect(result.toFixed(2)).toBe("4.50");
  expect(bodyContrastLabel(result)).toContain("<4.50:1 · Below");
  expect(bodyContrastLabel(4.5)).toContain("4.50:1 · Meets");
});
