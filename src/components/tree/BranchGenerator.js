import { CatmullRomCurve3, Vector3, Matrix4, Quaternion } from "three";

/** @param {number} seed */
export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
/** @typedef {{curve:CatmullRomCurve3,radius:number,tip:number,start:number,end:number,kind:string,parent:number,at:number}} Branch */
/** @typedef {{matrix:Matrix4,parent:number,at:number,start:number,end:number,phase:number,tint:number,accent:boolean}} Leaf */

/** Coordinates are in plant space, with the seed at the origin and Y up. */
export function generateTree(seed = 1703) {
  const random = seeded(seed);
  /** @param {number} magnitude */
  const vary = (magnitude) => (random() * 2 - 1) * magnitude;
  /** @type {Branch[]} */
  const branches = [];
  /** @type {Leaf[]} */
  const leaves = [];
  /** @type {Vector3[]} */
  const nodes = [];
  /** @param {number} parent @param {number} at @param {Vector3[]} points @param {number} radius @param {number} tip @param {number} start @param {number} end @param {string} kind */
  function add(parent, at, points, radius, tip, start, end, kind) {
    if (parent !== -1) {
      const b = branches[parent];
      points.unshift(b.curve.getPointAt(at));
      start = Math.max(start, b.start + (b.end - b.start) * (0.065 + 0.935 * at));
    }
    const curve = new CatmullRomCurve3(points);
    curve.arcLengthDivisions = 60;
    return branches.push({ curve, radius, tip, start, end, kind, parent, at }) - 1;
  }
  /** @param {number} parent @param {number} at @param {Vector3} direction @param {number} length @param {number} roll @param {boolean} accent */
  function blade(parent, at, direction, length, roll, accent = false) {
    const b = branches[parent],
      base = b.curve.getPointAt(at);
    const axis = direction.normalize();
    const cross = new Vector3().crossVectors(axis, new Vector3(0, 0, 1)).normalize();
    const orientation = new Matrix4().makeBasis(
      cross,
      axis,
      new Vector3().crossVectors(cross, axis),
    );
    const spin = new Quaternion().setFromAxisAngle(axis, roll);
    const rotation = new Quaternion().setFromRotationMatrix(orientation).premultiply(spin);
    const matrix = new Matrix4().compose(
      base,
      rotation,
      new Vector3(length * (1 + vary(0.16)), length, length),
    );
    const start =
      Math.max(0.47, b.start + (b.end - b.start) * (0.065 + 0.935 * at)) + random() * 0.018;
    leaves.push({
      matrix,
      parent,
      at,
      start,
      end: Math.min(0.72, start + 0.07 + random() * 0.036),
      phase: random() * 6.28,
      tint: random(),
      accent,
    });
  }
  const v = Vector3;
  const trunk = add(
    -1,
    0,
    [
      new v(),
      new v(-0.18, 0.61, 0.14),
      new v(-0.1, 1.19, 0.12),
      new v(0.28, 1.99, -0.12),
      new v(0.24, 2.55, -0.17),
      new v(-0.09, 3.31, 0.09),
      new v(0.045, 4.13, 0),
    ],
    0.194,
    0.036,
    0.18,
    0.45,
    "trunk",
  );

  // Buttresses subdivide into fine rootlets in front of and behind the stem.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + vary(0.23),
      len = 1.4 + random() * 1.24;
    const dir = new v(Math.cos(a), 0, Math.sin(a) * 0.65);
    const drop = 0.44 + random() * 0.84;
    const id = add(
      -1,
      0,
      [
        new v(0, 0.122, 0),
        dir.clone().multiplyScalar(0.31).setY(-0.135),
        dir
          .clone()
          .multiplyScalar(len * 0.55)
          .setY(-drop * 0.52),
        dir
          .clone()
          .multiplyScalar(len * 0.77)
          .setY(-drop * 0.63),
        dir.clone().multiplyScalar(len).setY(-drop),
      ],
      0.077 + random() * 0.037,
      0.004,
      0.013,
      0.127,
      "root",
    );
    for (let j = 0; j < 5; j++) {
      const at = 0.19 + 0.145 * j,
        base = branches[id].curve.getPointAt(at);
      const spread = dir
        .clone()
        .multiplyScalar(0.35 + random() * 0.42)
        .add(new v(vary(0.45), -0.26 - random() * 0.42, vary(0.4)));
      const child = add(
        id,
        at,
        [
          base
            .clone()
            .addScaledVector(spread, 0.48)
            .add(new v(vary(0.09), vary(0.08), 0)),
          base.clone().add(spread),
        ],
        0.025 * (1 - at * 0.69),
        0.001,
        0.018 + 0.114 * at,
        0.15 + random() * 0.025,
        "root",
      );
      const p = branches[child].curve.getPointAt(0.48);
      add(
        child,
        0.48,
        [
          p.clone().add(new v(vary(0.15), -0.1, 0.06)),
          p.clone().add(new v(vary(0.29), -0.2, vary(0.22))),
        ],
        0.009,
        0.0005,
        0.13,
        0.18,
        "root",
      );
    }
  }
  // The four front-facing forks are attachment slots, independent of release metadata.
  const forks = [
    [0.305, -2.47, 1.88, 0.44],
    [0.392, 2.51, 2.04, 0.56],
    [0.56, -2.01, 3.26, 0.31],
    [0.644, 1.87, 3.57, 0.28],
    [0.26, 0.93, 1.25, -1.64],
    [0.44, -1.64, 2.37, -1.28],
    [0.53, 1.44, 2.79, -1.46],
    [0.71, -0.65, 3.49, -1.13],
    [0.46, -0.72, 2.57, 1.22],
    [0.61, 1.04, 3.04, 1.04],
  ];
  for (const [index, [at, x, y, z]] of forks.entries()) {
    const base = branches[trunk].curve.getPointAt(at),
      dest = new v(x, y, z);
    const bend = new v(x * 0.215, 0.395 + vary(0.11), z * 0.24);
    const end = 0.537 + random() * 0.024;
    const stem = add(
      trunk,
      at,
      [
        base.clone().add(bend),
        base
          .clone()
          .lerp(dest, 0.64)
          .add(new v(0, -0.047, vary(0.21))),
        dest,
      ],
      0.096 * (1 - at * 0.45),
      0.014,
      0.45 + at * 0.04,
      end,
      "bough",
    );
    if (index < 4) nodes.push(branches[stem].curve.getPointAt(0.79));
    const side = Math.sign(x);
    for (let j = 0; j < 5; j++) {
      const t = 0.26 + j * 0.172 + 0.03 * Math.sin(index * 2.4 + j),
        origin = branches[stem].curve.getPointAt(t);
      const d = new v(
        side * (0.23 + random() * 0.42),
        j % 2 === 0 ? 0.5 + vary(0.23) : -0.26 + vary(0.15),
        vary(0.65),
      );
      const twig = add(
        stem,
        t,
        [
          origin
            .clone()
            .addScaledVector(d, 0.58)
            .add(new v(0, 0.09, 0)),
          origin.clone().add(d),
        ],
        0.031 - 0.01 * t,
        0.005,
        end - 0.006,
        end + 0.045,
        "twig",
      );
      for (let k = 0; k < 3; k++) {
        const axis =
          k === 2
            ? d.clone()
            : new v(
                side * (k ? 0.84 : 0.26),
                k ? -0.3 + vary(0.38) : 0.76 + vary(0.46),
                vary(0.85),
              );
        const size = (index < 4 ? 0.705 : 0.54) * (1 + vary(0.29)) * (k === 2 ? 1.14 : 0.88);
        blade(twig, [0.38, 0.7, 1][k], axis, size, vary(0.92));
      }
    }
    blade(stem, 1, new v(side, 0.16 + vary(0.42), vary(0.41)), 0.81 + vary(0.09), vary(0.68));
  }
  // Two deliberately taller terminal blades echo the sprout silhouette.
  for (const side of [-1, 1]) {
    const petiole = add(
      trunk,
      1,
      [new v(side * 0.11, 4.31, 0.06), new v(side * 0.25, 4.39, 0.09)],
      0.03,
      0.012,
      0.45,
      0.56,
      "twig",
    );
    blade(
      petiole,
      1,
      new v(side, side < 0 ? 0.95 : 0.67, 0.14),
      side < 0 ? 1.86 : 1.63,
      side * 0.22,
      true,
    );
  }
  return { branches, leaves, nodes };
}
