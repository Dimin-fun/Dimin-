import { MathUtils, Vector3 } from "three";

/** @param {number} progress */
export function framing(progress) {
  const s = MathUtils.smoothstep;
  const reveal = s(progress, 0, 0.18),
    rise = s(progress, 0.18, 0.45),
    branch = s(progress, 0.45, 0.72),
    settle = s(progress, 0.9, 1);
  return {
    height: 3.4 + reveal * 3.15 + rise * 0.79 + branch * 1.41 - settle * 0.16,
    focus: -0.17 - reveal * 0.28 + rise * 1.8 + branch * 0.62 - settle * 0.025,
    angle: -0.15 + rise * 0.085 + branch * 0.108 - settle * 0.043,
  };
}

export function cameraRig() {
  const axis = new Vector3();
  /** @param {import("three").Camera} camera @param {ReturnType<typeof framing>} pose @param {import("three").Vector2} pointer */
  return (camera, pose, pointer) => {
    const { height, focus, angle } = pose;
    const distance = height / (2 * Math.tan(Math.PI / 12));
    const yaw = angle + pointer.x * 0.065,
      pitch = pointer.y * 0.042;
    camera.position.set(
      distance * Math.sin(yaw),
      focus + distance * Math.sin(pitch),
      distance * Math.cos(yaw),
    );
    camera.lookAt(axis.set(0, focus, 0));
    camera.updateMatrixWorld();
  };
}
