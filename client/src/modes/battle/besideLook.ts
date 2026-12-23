import { clamp, smoothstep, wrapAngle, type Vec3 } from "@infinite-tower/shared";
import { BESIDE, EDGE_FRAMING } from "./wallEdge.js";

/** The foe's body, this far (m) either side of its middle, stays on the frame besides its outline's points. */
const FOE_HALF_M = 0.5;
/** Your body, this far either side of you. */
const ME_HALF_M = 0.35;

/**
 * From `eye`, the look point and width that frame you (`me` your spot, `floorY` the floor under you) and the foe (`foe`
 * its middle, `foeParts` its outline: feet, top and where its tells show, see foeShape.ts): tilted so the highest and
 * lowest of your head, your shoulders and its outline sit as far from the frame's top as its bottom; wide enough for all
 * of them, at least `fovRad`; turned from the foe toward you only as far as it must, and never so far that its outline
 * leaves the other edge.
 */
export function besideLook(eye: Vec3, me: Vec3, floorY: number, foe: Vec3, foeParts: readonly Vec3[],
  fovRad: number): { at: Vec3; fovRad: number } {
  const f = EDGE_FRAMING, tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.max(1e-6, Math.hypot(tx, tz));
  const past = { x: foe.x + (tx / tl) * BESIDE.lookPastM, z: foe.z + (tz / tl) * BESIDE.lookPastM };
  const yawTo = (p: { x: number; z: number }) => Math.atan2(p.x - eye.x, p.z - eye.z);
  const flatTo = (p: { x: number; z: number }) => Math.max(0.3, Math.hypot(p.x - eye.x, p.z - eye.z));
  const pitchTo = (p: Vec3) => Math.atan2(p.y - eye.y, flatTo(p));
  const midYaw = yawTo(foe), rel = (p: { x: number; z: number }) => wrapAngle(yawTo(p) - midYaw);
  // Across, as angles off the way to the foe's middle: the foe's outline (and its body's width), and you.
  const foeHalf = Math.atan(FOE_HALF_M / flatTo(foe));
  const foeRel = [...foeParts.map(rel), rel(past)];
  const foeLo = Math.min(-foeHalf, ...foeRel), foeHi = Math.max(foeHalf, ...foeRel);
  const meRel = rel(me), meHalf = Math.atan(ME_HALF_M / Math.max(0.5, flatTo(me)));
  const mine = [{ x: me.x, y: floorY + f.meTopM, z: me.z }, { x: me.x, y: floorY + f.meLowM, z: me.z }];
  const points = [...mine, ...foeParts];
  const pitches = points.map(pitchTo);
  const high = Math.max(...pitches), low = Math.min(...pitches), pitch = (high + low) / 2;
  // Wide enough up and down for the span, and across for all of it (at 16:9).
  const tallFov = high - low + 2 * f.marginRad;
  const acrossHalf = (Math.max(foeHi, meRel + meHalf) - Math.min(foeLo, meRel - meHalf)) / 2 + f.marginRad;
  const wideFov = 2 * Math.atan(Math.tan(Math.min(acrossHalf, 1.5)) / f.aspect);
  const fov = clamp(Math.max(tallFov, wideFov), fovRad, Math.max(fovRad, f.mostFovRad));
  // It looks past the foe, as near the way you walk and swing as it can, and turns toward you only as far as it must
  // to bring you in from the frame's edge; and never so far toward you that the foe's outline leaves the other edge.
  const half = Math.max(0, Math.atan(Math.tan(fov / 2) * f.aspect) - f.marginRad);
  const meWay = clamp(rel(past), meRel + meHalf - half, meRel - meHalf + half);
  const yaw = midYaw + clamp(meWay, foeHi - half, foeLo + half);
  // Right over you (crossing to your other side) the way to you swings round and these angles mean nothing: there it
  // looks down between your head and shoulders and the foe instead, so neither leaves the frame.
  const meShare = smoothstep(0.35, 0.9, Math.hypot(me.x - eye.x, me.z - eye.z));
  const reach = flatTo(past);
  // Its tilt then puts them as far from the top as from the bottom, as the frame shows them, not as angles alone.
  const level = centred(eye, points, yaw, pitch, false);
  const at = (w: Vec3) => ({ x: eye.x + w.x * reach, y: eye.y + w.y * reach, z: eye.z + w.z * reach });
  if (meShare >= 1) return { at: at(level), fovRad: fov };
  return { at: at(blendWay(overLook(eye, points), level, meShare)), fovRad: fov };
}

const unit = (p: Vec3, from: Vec3): Vec3 => {
  const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
};

/** `a` turned toward `b` by `share` (unit; a and b never opposite here). */
function blendWay(a: Vec3, b: Vec3, share: number): Vec3 {
  const x = a.x + (b.x - a.x) * share, y = a.y + (b.y - a.y) * share, z = a.z + (b.z - a.z) * share;
  const n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
}

/** From an eye over you: the way that puts all of `points` in the middle of the frame, across and up and down alike. */
function overLook(eye: Vec3, points: readonly Vec3[]): Vec3 {
  const sum = points.map((p) => unit(p, eye)).reduce((s, w) => ({ x: s.x + w.x, y: s.y + w.y, z: s.z + w.z }));
  return centred(eye, points, Math.atan2(sum.x, sum.z), Math.atan2(sum.y, Math.hypot(sum.x, sum.z)), true);
}

/**
 * The look from `yaw` and `pitch` turned so `points` spread as far each way from the frame's middle as they're seen
 * (their angles off the look, from a few passes): up and down, and also across with `across`.
 */
function centred(eye: Vec3, points: readonly Vec3[], yaw: number, pitch: number, across: boolean): Vec3 {
  const ways = points.map((p) => unit(p, eye));
  for (let pass = 0; pass < 4; pass++) {
    // Each point in the look's own frame: right, up, ahead.
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
    for (const w of ways) {
      const r = w.x * cy - w.z * sy, flatAhead = w.x * sy + w.z * cy;
      const ahead = Math.max(1e-3, flatAhead * cp + w.y * sp), up = w.y * cp - flatAhead * sp;
      lo = Math.min(lo, Math.atan2(up, ahead));
      hi = Math.max(hi, Math.atan2(up, ahead));
      left = Math.min(left, Math.atan2(r, ahead));
      right = Math.max(right, Math.atan2(r, ahead));
    }
    if (across) yaw += (left + right) / 2;
    pitch = clamp(pitch + (lo + hi) / 2, -1.45, 1.45);
  }
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}
