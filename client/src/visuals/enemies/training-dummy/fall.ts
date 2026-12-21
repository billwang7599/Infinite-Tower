import type { Scene } from "@babylonjs/core/scene.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";

interface Flat { x: number; z: number }

/**
 * A dummy's post stands on `pivot` (at its foot), which tips it over toward `fallYawRad`; `root` under it turns the
 * dummy back to face its own way, so standing it looks the same whichever way it's set to fall.
 */
export interface DummyRig {
  pivot: TransformNode;
  root: TransformNode;
  yawRad: number;
  fallYawRad: number;
}

export function dummyRig(scene: Scene, parent: TransformNode, footY: number, yawRad: number): DummyRig {
  const pivot = new TransformNode(`${parent.name}-pivot`, scene);
  pivot.parent = parent;
  pivot.position.y = footY;
  const root = new TransformNode(`${parent.name}-root`, scene);
  root.parent = pivot;
  const rig = { pivot, root, yawRad, fallYawRad: 0 };
  tipRig(rig, 0);
  return rig;
}

/** Set as it's knocked down: it falls straight away from the eye, so it never lies against the camera. */
export function fallFrom(rig: DummyRig, eye: Flat, at: Flat): void {
  const dx = at.x - eye.x, dz = at.z - eye.z;
  if (Math.hypot(dx, dz) > 1e-6) rig.fallYawRad = Math.atan2(dx, dz);
}

/** Tipped `tiltRad` over (0 standing) toward its fall. */
export function tipRig(rig: DummyRig, tiltRad: number): void {
  rig.pivot.rotation.set(tiltRad, rig.fallYawRad, 0);
  rig.root.rotation.y = rig.yawRad - rig.fallYawRad;
}
