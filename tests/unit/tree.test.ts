import { expect, it } from "vitest";
import { Vector3 } from "three";
import { generateTree } from "../../src/components/tree/BranchGenerator";
import { branchGeometry } from "../../src/components/tree/TreeGeometry";
import { leafGeometry } from "../../src/components/tree/LeafGeometry";
import { framing } from "../../src/components/tree/TreeCamera";
import { treeData } from "../../src/components/tree/TreeDataAdapter";
import { releases } from "../../src/config/releases";

it("generates a repeatable spatial structure with variation across seeds", () => {
  const tree = generateTree();
  const matrices = (seed: number) => generateTree(seed).leaves.map((l) => l.matrix.elements);
  expect(matrices(1703)).toEqual(tree.leaves.map((l) => l.matrix.elements));
  expect(matrices(42)).not.toEqual(matrices(1703));
  expect(tree.leaves.filter((l) => l.accent)).toHaveLength(2);
  expect(tree.nodes).toHaveLength(4);
  const depths = tree.leaves.map((l) => l.matrix.elements[14]);
  expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(2);
});
it("anchors every fork and leaf to an already grown point", () => {
  const { branches, leaves } = generateTree();
  for (const [i, b] of branches.entries()) {
    expect(b.radius).toBeGreaterThan(b.tip);
    expect(b.start).toBeLessThan(b.end);
    if (b.parent < 0) continue;
    expect(b.parent).toBeLessThan(i);
    const parent = branches[b.parent];
    expect(b.curve.points[0].distanceTo(parent.curve.getPointAt(b.at))).toBeLessThan(0.000001);
    expect(b.start).toBeGreaterThanOrEqual(parent.start + (parent.end - parent.start) * b.at);
  }
  for (const l of leaves) {
    const parent = branches[l.parent];
    expect(
      new Vector3().setFromMatrixPosition(l.matrix).distanceTo(parent.curve.getPointAt(l.at)),
    ).toBeLessThan(0.000001);
    expect(l.start).toBeGreaterThanOrEqual(parent.start + (parent.end - parent.start) * l.at);
    expect(l.end).toBeLessThanOrEqual(0.72);
  }
});
it("keeps mesh buffers finite and the triangle budget bounded", () => {
  const tree = generateTree();
  const bark = branchGeometry(tree.branches),
    blade = leafGeometry();
  for (const geo of [bark, blade]) {
    for (const attr of Object.values(geo.attributes))
      expect(attr.array.every(Number.isFinite)).toBe(true);
  }
  expect((bark.index!.count + blade.index!.count * tree.leaves.length) / 3).toBeLessThan(
    100000,
  );
  expect(framing(0.9).height).toBeGreaterThan(framing(1).height);
  bark.dispose();
  blade.dispose();
});
it("keeps release IDs independent of decoration, including empty and larger inputs", () => {
  expect(treeData([])).toEqual([]);
  const many = Array.from({ length: 500 }, (_, i) => ({ ...releases[0], name: "model-" + i }));
  const rows = treeData(many);
  expect(new Set(rows.map((r) => r.key)).size).toBe(500);
  expect(rows[0].family).toEqual(many[0].name);
  expect(treeData(releases).map((r) => r.source)).toEqual(releases.map((r) => r.source));
});
