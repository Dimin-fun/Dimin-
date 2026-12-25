import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { canonicalManifest, manifestDigest } from "../../src/shared/manifest.js";
import {
  confirmEvidence,
  prepareImport,
  parseMetadata,
} from "../../src/server/catalog/metadata";
import vector from "../fixtures/catalog/TEST-ONLY.json";
const sample = readFileSync("docs/qwen-metadata.json");
const record = parseMetadata(sample);
const encode = (data: unknown) => Buffer.from(JSON.stringify(data));
it("matches the Python golden bytes and digest independently of key and file order", async () => {
  const input = structuredClone(vector.input);
  expect(Buffer.from(canonicalManifest(input)).toString("utf8")).toBe(vector.canonical);
  expect(await manifestDigest(input)).toBe(vector.digest);
  expect(input).toEqual(vector.input);
  input.files.reverse();
  expect(await manifestDigest(input)).toBe(vector.digest);
  input.files[0].sha256 = "0".repeat(64);
  expect(await manifestDigest(input)).not.toBe(vector.digest);
});
it("refuses ambiguous paths and invalid sizes", () => {
  const item = vector.input.files[0];
  for (const path of [
    "A.txt",
    "a.TXT",
    "../bad",
    "NUL.txt",
    "x/COM2",
    "a////b",
    "a/b/..",
    "x\\y",
    "/root",
    "a.",
    "x:",
    " ",
  ])
    expect(() =>
      canonicalManifest({ ...vector.input, files: [{ ...item, path }, vector.input.files[1]] }),
    ).toThrow();
  for (const bytes of [null, "00", "-1", 12, "1.5", "9223372036854775808"])
    expect(() => canonicalManifest({ ...vector.input, files: [{ ...item, bytes }] })).toThrow();
});
it("requires the exact source, observation and file evidence", async () => {
  const file = record.artifacts[0];
  for (const change of [
    { sourceUrl: undefined },
    { sourceUrl: "https://example.org" },
    { publisher: "other" },
    { revision: "main" },
    { observedAt: "today" },
    { artifacts: [file, file] },
    { artifacts: [{ ...file, sha256: null }] },
    { artifacts: [{ ...file, bytes: null }] },
    { secret: "test" },
  ]) {
    await expect(prepareImport(encode({ ...record, ...change }))).rejects.toThrow();
  }
  for (const data of [
    "{",
    "{}",
    '{"a":1,"a":1}',
    sample.toString().replace("{", String.raw`{"\u006eame":"fake",`),
  ])
    expect(() => parseMetadata(Buffer.from(data))).toThrow();
});
it("checks pinned publisher evidence again before a trusted import", async () => {
  const first = await prepareImport(sample);
  expect(first.digest).toBe("ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a");
  expect(first.release.artifacts[0].digestSource).toBe("publisher");
  expect(() => confirmEvidence(first, first)).not.toThrow();
  for (const change of [
    { license: "different" },
    { observedAt: "2001-01-01T00:00:00Z" },
    { parameterCount: "42" },
    { artifacts: [{ ...record.artifacts[0], sha256: "a".repeat(64) }] },
  ]) {
    const changed = await prepareImport(encode({ ...record, ...change }));
    expect(() => confirmEvidence(first, changed)).toThrow();
  }
});

it("rejects malformed sizes and duplicate paths at each validation boundary", () => {
  const file = record.artifacts[0];
  for (const paths of [
    ["D/i", "d/I"],
    ["a", "a-", "A/child"],
    ["x", "X"],
  ]) {
    const items = paths.map((path) => ({ ...file, path }));
    expect(() => parseMetadata(encode({ ...record, artifacts: items }))).toThrow();
    expect(() => canonicalManifest({ ...vector.input, files: items })).toThrow();
  }
  for (const value of ["bad", "1.1", "9223372036854775808", "1".repeat(10000)]) {
    expect(() => parseMetadata(encode({ ...record, parameterCount: value }))).toThrow();
  }
});
it("accepts the largest valid selection even when its paths exceed a Windows command line", () => {
  const files = Array.from({ length: 1000 }, (_, index) => ({
    ...record.artifacts[0],
    path: "nested/model/artifacts/selection/" + index + ".bin",
  }));
  const input = encode({ ...record, artifacts: files });
  expect(input.byteLength).toBeGreaterThan(32767);
  expect(parseMetadata(input).artifacts).toHaveLength(1000);
  expect(() => parseMetadata(encode({ ...record, artifacts: [...files, files[0]] }))).toThrow();
});
