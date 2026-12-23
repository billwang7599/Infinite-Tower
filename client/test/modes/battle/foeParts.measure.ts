// Measures (prints) how long the boar's head and the giant's arms leave the frame, and how steep the view gets.
// Run: npx tsx client/test/modes/battle/foeParts.measure.ts
import {
  arena, BOAR, boarHead, downRad, FRAME_TIME, GIANT, giantArms, lost, mineLost, PINNED_M, RADIUS_M, stand, type Scene,
} from "./foeParts.harness.js";

const DEG = 180 / Math.PI;
interface Tally { headRun: number; headFrames: number; mineRun: number; steepRun: number; steepest: number; frames: number }
const tally = (): Tally => ({ headRun: 0, headFrames: 0, mineRun: 0, steepRun: 0, steepest: 0, frames: 0 });
function watch(t: Tally, s: Scene, parts: (s: Scene) => Record<string, { x: number; y: number; z: number }>) {
  let head = 0, mine = 0, steep = 0;
  return () => {
    const off = lost(s, parts(s)).length > 0, me = mineLost(s).length > 0, d = downRad(s);
    head = off ? head + 1 : 0; mine = me ? mine + 1 : 0; steep = d > 50 / DEG ? steep + 1 : 0;
    t.headRun = Math.max(t.headRun, head); t.headFrames += off ? 1 : 0; t.mineRun = Math.max(t.mineRun, mine);
    t.steepRun = Math.max(t.steepRun, steep); t.steepest = Math.max(t.steepest, d); t.frames++;
  };
}
const show = (name: string, t: Tally) => console.log(
  `${name.padEnd(46)} foe part lost: longest ${t.headRun} frames, ${t.headFrames}/${t.frames} in all; you lost ${t.mineRun}; ` +
  `steeper than 50°: longest ${t.steepRun}, steepest ${(t.steepest * DEG).toFixed(0)}°`);

// 1. Pinned, strafing along the edge past a boar standing 1.3 to 3.5 m off, turned to you or mid-turn.
for (const speed of [6, 9, 12]) {
  const t = tally();
  for (const foeM of [1.3, 2, 3, 3.5]) for (const way of [1, -1]) for (const turn of [0, 0.7, -0.7]) {
    const s = arena(BOAR), a0 = 0.9;
    stand(s, a0, PINNED_M, foeM); s.face(turn);
    for (let i = 0; i < 240; i++) s.frame();
    const foe = { ...s.foe }, w = watch(t, s, boarHead);
    for (let i = 1; i <= Math.round(150 * 6 / speed); i++) {
      const a = a0 + way * ((speed * FRAME_TIME * i) / PINNED_M);
      Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M });
      Object.assign(s.foe, foe); s.face(turn); s.frame(); w();
    }
  }
  show(`boar, strafing along the edge at ${speed} m/s`, t);
}
// 2. Circling a boar at the edge, a quarter turn and back.
for (const speed of [6, 9, 12]) {
  const t = tally();
  for (const outM of [RADIUS_M - 1.5, PINNED_M]) for (const foeM of [1.3, 2, 3]) for (const way of [1, -1]) for (const turn of [0, 0.7, -0.7]) {
    const s = arena(BOAR);
    stand(s, 0.9, outM, foeM); s.face(turn);
    for (let i = 0; i < 240; i++) s.frame();
    const foe = { ...s.foe }, w = watch(t, s, boarHead);
    let ang = Math.atan2(s.me.x - foe.x, s.me.z - foe.z);
    for (let i = 1; i <= 90; i++) {
      ang += (way * (i <= 45 ? 1 : -1) * speed * FRAME_TIME) / foeM;
      const at = { x: foe.x + Math.sin(ang) * foeM, z: foe.z + Math.cos(ang) * foeM }, r = Math.hypot(at.x, at.z);
      const k = r > PINNED_M ? PINNED_M / r : 1;
      Object.assign(s.me, { x: at.x * k, z: at.z * k }); s.face(turn); s.frame(); w();
    }
  }
  show(`boar, circling it at the edge at ${speed} m/s`, t);
}
// 3. Pinned with the giant 3 to 11 m off, standing, then strafing along the edge.
for (const foeM of [3, 6, 9, 11]) {
  const t = tally(), s = arena(GIANT);
  stand(s, 0.9, PINNED_M, foeM); s.face();
  const w = watch(t, s, giantArms);
  for (let i = 0; i < 300; i++) { s.frame(); if (i >= 120) w(); }
  console.log(`giant ${foeM} m, standing: lost ${lost(s, giantArms(s)).join(", ") || "nothing"}`);
  const foe = { ...s.foe };
  for (const way of [1, -1]) for (let i = 1; i <= 150; i++) {
    const a = 0.9 + way * ((6 * FRAME_TIME * i) / PINNED_M);
    Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M });
    Object.assign(s.foe, foe); s.face(); s.frame(); w();
  }
  show(`giant ${foeM} m, pinned and strafing`, t);
}
