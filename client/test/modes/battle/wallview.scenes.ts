import { arena, BOAR, GIANT, KOBOLD, type Kind } from "./wallview.harness.js";

// The views that the wall-aim change must leave exactly as they were: aiming in the open or with room behind you, and
// backed to the wall without aiming. Each plays a fixed script; `record` gives the view at a few of its frames.

export interface Scene { name: string; kind: Kind; a: number; wallM: number; foeM: number; aimFrom: number | null; aimTo: number }
export const UNCHANGED: Scene[] = [
  { name: "open, foe 4 m, aiming", kind: KOBOLD, a: 0.3, wallM: 16, foeM: 4, aimFrom: 240, aimTo: 330 },
  { name: "open, foe 1 m, aiming", kind: KOBOLD, a: 0.3, wallM: 16, foeM: 1, aimFrom: 240, aimTo: 330 },
  { name: "open, boar 3 m, aiming", kind: BOAR, a: 1.2, wallM: 16, foeM: 3, aimFrom: 240, aimTo: 330 },
  { name: "6 m from the wall, foe 3 m, aiming", kind: KOBOLD, a: 2.1, wallM: 6, foeM: 3, aimFrom: 240, aimTo: 330 },
  { name: "pinned, Kobold 1.2 m, not aiming", kind: KOBOLD, a: 0.7, wallM: 0.36, foeM: 1.2, aimFrom: null, aimTo: 0 },
  { name: "pinned, boar 3 m, not aiming", kind: BOAR, a: 3.9, wallM: 0.36, foeM: 3, aimFrom: null, aimTo: 0 },
  { name: "pinned, giant 6 m, not aiming", kind: GIANT, a: 5.1, wallM: 0.36, foeM: 6, aimFrom: null, aimTo: 0 },
];
export const RECORDED_FRAMES = [240, 250, 260, 300, 335, 350, 420];

export function record(scene: Scene): number[][] {
  const s = arena(scene.kind), out: number[][] = [];
  s.place(scene.a, scene.wallM, scene.foeM);
  for (let i = 0; i <= RECORDED_FRAMES.at(-1)!; i++) {
    s.aim(scene.aimFrom !== null && i >= scene.aimFrom && i < scene.aimTo);
    s.frame();
    if (RECORDED_FRAMES.includes(i)) {
      const { eye, at, fovRad, yaw, pitch } = s.view;
      out.push([eye.x, eye.y, eye.z, at.x, at.y, at.z, fovRad, yaw, pitch]);
    }
  }
  return out;
}
