import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Color,
} from "three";

// One blade, rooted at y=0. A slight cup and crease catch the key light.
/** @param {boolean} [compact] */
export function leafGeometry(compact = false) {
  const xyz = [],
    uv = [],
    indices = [];
  const rows = compact ? 12 : 16,
    cols = compact ? 6 : 8;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      envelope = Math.sin(Math.PI * t ** 0.9) ** 0.84;
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const x = (0.246 * u * (1 + 0.092 * u) + 0.021 * Math.sin(t * 5)) * envelope;
      const z =
        0.138 * Math.sin(t * Math.PI) -
        0.071 * t * t +
        envelope * (0.074 * Math.abs(u) - 0.027 * u * u + 0.051 * u * (t - 0.42));
      xyz.push(x, t, z);
      uv.push(u, t);
      const n = i * (cols + 1) + j;
      if (i < rows && j < cols)
        indices.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** @param {ReturnType<typeof import("./BranchGenerator").generateTree>["leaves"]} leaves
 * @param {import("three").Material} material
 * @param {boolean} [compact] */
export function canopy(leaves, material, compact = false) {
  const geo = leafGeometry(compact);
  const sorted = [...leaves].sort(
    (a, b) => Number(b.accent) - Number(a.accent) || a.phase - b.phase,
  );
  const mesh = new InstancedMesh(geo, material, leaves.length);
  /** @type {number[]} */
  const timing = [];
  sorted.forEach(({ matrix, start, end, phase, tint, accent }, i) => {
    mesh.setMatrixAt(i, matrix);
    const color = new Color("#164e30").lerp(new Color("#85a957"), tint ** 1.75);
    if (accent) color.set("#326838");
    mesh.setColorAt(i, color);
    timing.push(start, end, phase);
  });
  geo.setAttribute("leafTiming", new InstancedBufferAttribute(new Float32Array(timing), 3));
  mesh.frustumCulled = false;
  return mesh;
}
