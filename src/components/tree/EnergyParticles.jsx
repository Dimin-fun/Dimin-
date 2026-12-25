import { wind } from "./TreeMaterials";
import { useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils } from "three";

/** @param {{tree:ReturnType<typeof import("./BranchGenerator").generateTree>,uniforms:ReturnType<typeof import("./TreeMaterials").treeUniforms>,lean:boolean}} props */
export default function EnergyParticles({ tree, uniforms, lean }) {
  const { geometry, routes } = useMemo(() => {
    // Join each flow path to the exact section of trunk feeding its branch.
    const routes = tree.branches
      .filter((b) => b.kind === "bough" || (b.kind === "root" && b.parent === -1))
      .map((b) => {
        const points = [];
        if (b.kind === "bough")
          for (let i = 0; i < 30; i++)
            points.push(tree.branches[0].curve.getPointAt((i / 30) * b.at));
        points.push(...b.curve.getSpacedPoints(40));
        return { points, root: b.kind === "root" };
      });
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(routes.length * 6), 3),
    );
    geometry.setAttribute(
      "energy",
      new Float32BufferAttribute(new Float32Array(routes.length * 2), 1),
    );
    return { geometry, routes };
  }, [tree]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    const p = uniforms.uGrowth.value,
      t = uniforms.uTime.value;
    const positions = geometry.getAttribute("position"),
      strength = geometry.getAttribute("energy");
    const flow =
      MathUtils.smoothstep(p, 0.72, 0.79) * (1 - 0.7 * MathUtils.smoothstep(p, 0.9, 1));
    const pulse =
      MathUtils.smoothstep(p, 0.025, 0.08) * (1 - MathUtils.smoothstep(p, 0.18, 0.29));
    if (!pulse && !flow) {
      if (geometry.drawRange.count !== 0) geometry.setDrawRange(0, 0);
      return;
    }
    let n = 0;
    routes.forEach(({ points, root }, i) => {
      const level = root ? pulse : flow;
      if (level <= 0 || (lean && i % 2)) return;
      for (let j = 0; j < (root || lean ? 1 : 2); j++) {
        const u = (t * (root ? 0.265 : 0.165) + i * 0.618 + j * 0.5 + (root ? 2 * p : p)) % 1;
        const a = u * (points.length - 1),
          index = Math.floor(a);
        const from = points[index],
          to = points[index + 1],
          f = a - index;
        if (root && u > MathUtils.smoothstep(p, 0, 0.145)) continue;
        positions.setXYZ(
          n,
          from.x + (to.x - from.x) * f,
          from.y + (to.y - from.y) * f,
          from.z + (to.z - from.z) * f + (root ? 0.012 : 0.018),
        );
        strength.setX(n++, level * Math.sin(u * Math.PI));
      }
    });
    geometry.setDrawRange(0, n);
    positions.needsUpdate = strength.needsUpdate = true;
  });
  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={AdditiveBlending}
        vertexShader={`attribute float energy; varying float power;
   uniform float uTime,uInfluence;
   uniform vec2 uPointer;
   void main(){
    power=energy;
    vec4 mvPosition=vec4(position,1.);
    ${wind}
    gl_Position=projectionMatrix*modelViewMatrix*mvPosition;
    gl_PointSize=5.+11.*energy;
   }`}
        fragmentShader={`varying float power;void main(){
    float d=length(gl_PointCoord-.5);
    float v=(1.-smoothstep(.05,.16,d))+.37*(1.-smoothstep(.03,.49,d));
    gl_FragColor=vec4(.76,.88,.49,v*power);
   }`}
      />
    </points>
  );
}
