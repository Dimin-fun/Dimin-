import { BufferAttribute, BufferGeometry, Color, Vector3, SphereGeometry } from "three";

/** Build a single indexed mesh. Each transported frame is perpendicular to the tangent.
 * @param {ReturnType<typeof import("./BranchGenerator").generateTree>["branches"]} branches */
export function branchGeometry(branches) {
  // Rings shrink onto the centerline ahead of the growing tip.
  const xyz = [],
    centers = [],
    time = [],
    colours = [],
    indices = [];
  for (const b of branches) {
    const root = b.kind === "root",
      main = b.kind === "trunk";
    const sides = main ? 22 : root ? 5 : b.kind === "bough" ? 10 : 6;
    const count = main ? 65 : b.kind === "bough" ? 26 : b.radius > 0.065 ? 18 : 8;
    const normal = new Vector3(0, 0, 1),
      binormal = new Vector3();
    const colour = new Color(root ? "#576239" : main ? "#4a6339" : "#526e33");
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        center = b.curve.getPointAt(t),
        axis = b.curve.getTangentAt(t);
      normal.addScaledVector(axis, -normal.dot(axis)).normalize();
      binormal.crossVectors(axis, normal);
      const radius = b.tip + (b.radius - b.tip) * Math.pow(1 - t, 0.84);
      const flare = main ? 1 + 0.34 * Math.exp(-t * 21) : 1;
      for (let j = 0; j < sides; j++) {
        const angle = (j / sides) * Math.PI * 2;
        const ridge = 0.58 * Math.sin(5 * angle + t * 5) + 0.42 * Math.sin(8 * angle - t * 9);
        const r = radius * flare * (1 + 0.088 * ridge);
        const p = center
          .clone()
          .addScaledVector(normal, Math.cos(angle) * r)
          .addScaledVector(binormal, Math.sin(angle) * r);
        if (main) {
          // Sink the collar into the radial roots and taper the underside.
          p.y -= (0.14 + 0.03 * ridge) * Math.exp(-t * 37);
          p.x *= 1 - 0.79 * Math.exp(-t * 90);
          p.z *= 1 - 0.79 * Math.exp(-t * 90);
        }
        const n = xyz.length / 3;
        xyz.push(...p.toArray());
        centers.push(...center.toArray());
        const span = b.end - b.start;
        time.push(b.start + span * (0.065 + 0.935 * t), span * 0.065);
        const shade = (0.85 + 0.22 * ridge) * (root ? 0.76 + 0.4 * t : 0.72 + 0.36 * t);
        colours.push(colour.r * shade, colour.g * shade, colour.b * shade);
        if (i < count) {
          const k = j === sides - 1 ? n - j : n + 1;
          indices.push(n, k, n + sides, k, k + sides, n + sides);
        }
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setIndex(indices);
  for (const [name, data] of Object.entries({
    position: xyz,
    centerLine: centers,
    growth: time,
    color: colours,
  })) {
    geo.setAttribute(
      name,
      new BufferAttribute(new Float32Array(data), name === "growth" ? 2 : 3),
    );
  }
  geo.computeVertexNormals();
  return geo;
}

// A tapered seed coat with longitudinal ridges and a recessed seam.
export function seedGeometry() {
  const seed = new SphereGeometry(1, 48, 28);
  const position = seed.getAttribute("position");
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const ridge = Math.sin(14 * angle + y * 1.4) * 0.035;
    const seam = Math.exp(-100 * (x + 0.17 + 0.14 * y * y) ** 2) * Math.max(0, z);
    const width = 1 - 0.32 * y + ridge;
    position.setXYZ(i, x * width, y, z * width - 0.145 * seam);
    const color = new Color("#8a6c36").multiplyScalar(0.86 + ridge * 4 + 0.1 * y - 0.65 * seam);
    colors.push(...color.toArray());
  }
  seed.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  seed.computeVertexNormals();
  return seed;
}
