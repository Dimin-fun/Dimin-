"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState, useRef } from "react";
import { Vector2, Vector3, MathUtils, Color, WebGLRenderer } from "three";
import { generateTree } from "./BranchGenerator";
import { branchGeometry, seedGeometry } from "./TreeGeometry";
import { canopy } from "./LeafGeometry";
import { treeUniforms, botanicalMaterial } from "./TreeMaterials";
import TreeLighting from "./TreeLighting";
import { cameraRig, framing } from "./TreeCamera";
import EnergyParticles from "./EnergyParticles";

/** @typedef {{progress:import("motion/react").MotionValue<number>,running:boolean,wrapper:React.RefObject<HTMLDivElement|null>,onFailure:()=>void,onReady:()=>void}} SceneProps */

// Fiber also requests context loss during delayed unmount. A device that
// already lost its context cannot supply the extension for a second release.
/** @param {import("three").WebGLRendererParameters} params */
function renderer({ canvas }) {
  const gl = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const context = gl.getContext();
  gl.forceContextLoss = () => {
    if (!context.isContextLost()) context.getExtension("WEBGL_lose_context")?.loseContext();
  };
  return gl;
}

function build() {
  const tree = generateTree(),
    uniforms = treeUniforms();
  const wood = branchGeometry(tree.branches);
  const bark = botanicalMaterial(uniforms, false);
  // Keep the chosen blade topology for this scene's lifetime across orientation changes.
  const compact = matchMedia("(max-width:760px), (pointer:coarse)").matches;
  const leaves = canopy(tree.leaves, botanicalMaterial(uniforms, true), compact);
  // Approximate contact occlusion under overlapping blades, baked once per tree.
  const shade = new Color();
  const base = new Vector3(),
    other = new Vector3();
  for (let i = 0; i < leaves.count; i++) {
    base.fromArray(leaves.instanceMatrix.array, i * 16 + 12);
    let occlusion = 0;
    for (let j = 0; j < leaves.count; j++) {
      other.fromArray(leaves.instanceMatrix.array, j * 16 + 12);
      if (other.y > base.y) occlusion += Math.max(0, 1 - base.distanceToSquared(other)) * 0.065;
    }
    leaves.getColorAt(i, shade);
    leaves.setColorAt(i, shade.multiplyScalar(Math.max(0.56, 1 - occlusion)));
  }
  return { tree, uniforms, wood, bark, leaves, seed: seedGeometry() };
}

/** @param {SceneProps & {lean:boolean, lowerQuality:()=>void}} props */
function Plant({ progress, wrapper, onReady, onFailure, running, lean, lowerQuality }) {
  const { tree, uniforms, wood, bark, leaves, seed } = useMemo(() => build(), []);
  const cameraUpdate = useMemo(() => cameraRig(), []);
  const gl = useThree((state) => state.gl);
  const runtime = useRef({
    buttons: /** @type {HTMLElement[]} */ ([]),
    uniforms,
    leaves,
    pointer: new Vector2(),
    aim: new Vector2(),
    projected: new Vector3(),
    positions: /** @type {string[]} */ ([]),
    hover: 0,
    frames: 0,
    duration: 0,
    reported: false,
  });
  useEffect(() => {
    const motion = runtime.current;
    const target = wrapper.current;
    if (!target) return;
    const buttons = Array.from(target.querySelectorAll("[data-node]")).filter(
      (b) => b instanceof HTMLElement,
    );
    motion.buttons = buttons;
    motion.positions = [];
    /** @param {PointerEvent} event */
    function move(event) {
      if (!target || event.pointerType === "touch") return;
      const r = target.getBoundingClientRect();
      motion.aim
        .set(
          ((event.clientX - r.left) / r.width) * 2 - 1,
          1 - ((event.clientY - r.top) / r.height) * 2,
        )
        .clampScalar(-1, 1);
      motion.hover = 1;
    }
    function leave() {
      motion.aim.set(0, 0);
      motion.hover = 0;
    }
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFailure);
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerleave", leave);
    target.setAttribute("data-quality", "full");
    buttons.forEach((b) => b.setAttribute("data-attached", ""));
    return () => {
      canvas.removeEventListener("webglcontextlost", onFailure);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerleave", leave);
      target.removeAttribute("data-quality");
      target.removeAttribute("data-mature");
      buttons.forEach((b) => {
        b.removeAttribute("data-attached");
        b.removeAttribute("style");
      });
    };
  }, [gl, wrapper, onFailure]);
  useEffect(
    () => () => {
      seed.dispose();
      wood.dispose();
      bark.dispose();
      leaves.geometry.dispose();
      leaves.material.dispose();
      leaves.dispose();
    },
    [seed, wood, bark, leaves],
  );
  useEffect(() => {
    const motion = runtime.current;
    motion.frames = 0;
    motion.duration = 0;
  }, [running, lean]);
  useFrame(({ camera, size }, delta) => {
    const motion = runtime.current;
    const uniforms = motion.uniforms;
    if (!running && motion.reported) return;
    const dt = Math.min(delta, 0.08);
    const p = progress.get();
    uniforms.uGrowth.value = p;
    uniforms.uTime.value += dt;
    motion.pointer.lerp(motion.aim, 1 - Math.exp(-dt * 7));
    const pose = framing(p);
    const { focus, height } = pose;
    motion.leaves.visible = p > 0.47;
    uniforms.uPointer.value.copy(motion.pointer).multiplyScalar(height / 2);
    uniforms.uPointer.value.y += focus;
    uniforms.uInfluence.value = MathUtils.damp(uniforms.uInfluence.value, motion.hover, 8, dt);
    cameraUpdate(camera, pose, motion.pointer);
    const el = wrapper.current;
    // Keep targets in sync with the displayed pose, including a paused tree.
    if (motion.buttons.length) el?.toggleAttribute("data-mature", p >= 0.9);
    if (p >= 0.9 && motion.buttons.length) {
      const buttons = motion.buttons;
      tree.nodes.forEach((point, i) => {
        const button = buttons[i];
        if (!(button instanceof HTMLElement)) return;
        const pos = motion.projected.copy(point).project(camera);
        const x = (pos.x * size.width) / 2,
          y = (-pos.y * size.height) / 2;
        const transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        if (motion.positions[i] !== transform) {
          motion.positions[i] = transform;
          button.style.transform = transform;
        }
      });
    }
    if (!motion.reported) {
      motion.reported = true;
      onReady();
    }
    // Exclude first-frame shader compilation, resume and tab-switch gaps.
    if (!running || delta <= 0) return;
    motion.frames++;
    if (motion.frames > 10) motion.duration += delta;
    if (motion.frames >= 70 || motion.duration >= 2.2) {
      const mean = motion.duration / (motion.frames - 10);
      motion.frames = 0;
      motion.duration = 0;
      if (!lean && mean > 0.031) {
        lowerQuality();
        el?.setAttribute("data-quality", "economy");
      } else if (lean && mean > 0.068) onFailure();
    }
  }, -1);
  return (
    <>
      <TreeLighting />
      <mesh geometry={wood} material={bark} frustumCulled={false} />
      <primitive
        object={leaves}
        count={lean ? Math.ceil(tree.leaves.length * 0.74) : tree.leaves.length}
      />
      <mesh geometry={seed} scale={[0.167, 0.25, 0.149]} rotation={[0.12, 0.1, -0.44]}>
        <meshStandardMaterial vertexColors roughness={0.86} />
      </mesh>
      <EnergyParticles tree={tree} uniforms={uniforms} lean={lean} />
    </>
  );
}

/** @param {SceneProps} props */
export default function TreeScene(props) {
  const [lean, setLean] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia("(max-width:760px)").matches);
  useEffect(() => {
    const mq = matchMedia("(max-width:760px)");
    const update = () => setMobile(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return (
    <Canvas
      flat
      camera={{ fov: 30, near: 0.1, far: 60, position: [0, 0, 16] }}
      dpr={lean ? 0.85 : [0.85, mobile ? 1 : 1.5]}
      gl={renderer}
      frameloop={props.running ? "always" : "demand"}
    >
      <Plant {...props} lean={lean} lowerQuality={() => setLean(true)} />
    </Canvas>
  );
}
