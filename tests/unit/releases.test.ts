import { it, expect } from "vitest";
import { releases, searchReleases } from "../../src/config/releases";
it("pins each publisher reference to a complete revision", () => {
  expect(releases).toHaveLength(4);
  for (const release of releases) {
    expect(release.revision).toMatch(/^[a-f0-9]{40}$/);
    expect(release.source).toBe(
      `https://huggingface.co/${release.publisher}/${release.name}/tree/${release.revision}`,
    );
    expect(release.bytes).toBeGreaterThan(0);
    expect(release.parameters).toBeGreaterThan(0);
  }
});
it("searches across fields and recognizes revision prefixes", () => {
  expect(searchReleases("  GOOGLE t5  ")).toEqual([releases[2]]);
  expect(searchReleases("a10cc15")).toEqual([releases[1]]);
  expect(searchReleases("missing")).toHaveLength(0);
  expect(searchReleases(" ")).toEqual(releases);
});
