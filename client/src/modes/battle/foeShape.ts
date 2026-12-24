import { clamp, Enemy, Fighter, type Entity, type Vec3, type World } from "@infinite-tower/shared";
import { GIANT_HEIGHT_M } from "./giantView.js";

/**
 * The locked foe's drawn shape as the close view frames it, roughly, from its fight body alone: not just its feet and
 * top over its middle but where its tells show. A beast's head is drawn out in front of its ball along its facing (a
 * boar's snout about 2.1 of its radii ahead), standing back from you when you're right in front, so it never comes
 * nearer than your body; a giant's arms hang out either side, about 1.6 of its radii, from near the floor to its
 * shoulders. Only what the camera looks at: never the fight's reach or hit shapes.
 */
export const FOE_SHAPE = {
  /** Its head's front and brow: this many radii ahead, at this share of its height. */
  frontRadii: 2.1, frontHeightShare: 0.55, browRadii: 1.1, browHeightShare: 0.76,
  /** Its front's half width, your body's radius, and the most it stands back from you. */
  frontHalfM: 0.17, meRadiusM: 0.35, mostBackM: 1.3,
  /** A giant's arms: this many radii out to either side, from `armLowShare` to `armHighShare` of its height. */
  armRadii: 1.6, armLowShare: 0.1, armHighShare: 0.88,
} as const;

/**
 * How far (m) a beast of radius `r` at `at`, facing `way`, is drawn standing back from you at `me`, so its front stops
 * at your body when you're in its way (snoutRoom.ts's rule).
 */
export function standsBackM(at: Vec3, way: { x: number; z: number }, r: number, me: Vec3): number {
  const s = FOE_SHAPE, tx = me.x - at.x, tz = me.z - at.z;
  const along = tx * way.x + tz * way.z, side = tx * way.z - tz * way.x, lane = s.meRadiusM + s.frontHalfM;
  return along > 0 && Math.abs(side) < lane
    ? clamp(s.frontRadii * r - s.frontHalfM - (along - Math.sqrt(lane * lane - side * side)), 0, s.mostBackM) : 0;
}

/** The points to frame on the foe `lock` standing at `at` (its middle), its feet at `floorY`, with you at `me`. */
export function foeOutline(world: World, lock: Entity, at: Vec3, floorY: number, me: Vec3): Vec3[] {
  const fighter = world.get(lock, Fighter), heightM = fighter?.heightM ?? 0, r = fighter?.radius ?? 0;
  const s = FOE_SHAPE, points: Vec3[] = [{ x: at.x, y: floorY, z: at.z }, { x: at.x, y: floorY + heightM, z: at.z }];
  if (r <= 0) return points;
  const tx = me.x - at.x, tz = me.z - at.z, tl = Math.max(1e-6, Math.hypot(tx, tz));
  if (heightM > GIANT_HEIGHT_M) {
    // Its arms, out to either side as it faces you.
    const ox = (tz / tl) * s.armRadii * r, oz = (-tx / tl) * s.armRadii * r;
    for (const side of [-1, 1]) {
      for (const share of [s.armLowShare, s.armHighShare]) {
        points.push({ x: at.x + ox * side, y: floorY + heightM * share, z: at.z + oz * side });
      }
    }
    return points;
  }
  const yaw = world.get(lock, Enemy)?.yaw;
  const fx = yaw === undefined ? tx / tl : Math.sin(yaw), fz = yaw === undefined ? tz / tl : Math.cos(yaw);
  const back = standsBackM(at, { x: fx, z: fz }, r, me);
  for (const [radii, share] of [[s.frontRadii, s.frontHeightShare], [s.browRadii, s.browHeightShare]] as const) {
    const ahead = Math.max(0, radii * r - back);
    points.push({ x: at.x + fx * ahead, y: floorY + heightM * share, z: at.z + fz * ahead });
  }
  return points;
}
