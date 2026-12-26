/** Applies each actor's velocity by the shared walking rule, and turns it the way it's walking. */
import { moveWalker, type Entity, type System, type Vec2, type WorldMap } from "@infinite-tower/shared";
import { OverworldActor, OverworldPos, type OverworldActorData } from "../components.js";
import type { OverworldContext } from "../context.js";
import { nearestPad, PAD_RING, padDist, padsIn } from "../padRing.js";
import { Asleep } from "../sleep.js";

/** Set the actor walking along (dx, dz), `dist` long, at `speed` tiles/s. */
export function steerToward(actor: OverworldActorData, dx: number, dz: number, dist: number, speed: number): void {
  actor.vx = (dx / dist) * speed;
  actor.vz = (dz / dist) * speed;
}

/** Turn the sprite toward +x or -x, unless `dx` is too small to tell. */
export function faceToward(actor: OverworldActorData, dx: number): void {
  if (Math.abs(dx) > 0.1) actor.facing = dx > 0 ? 1 : -1;
}

/** Made less than this share of the way it wanted, it's stuck square against something and steps aside. */
const STUCK_SHARE = 0.5;

/**
 * Moves by the shared walking rule. Stopped nearly head-on by something solid (a tree, a rock), the walking rule
 * would leave it standing, so it steps the rest of the way along the face that stopped it: the way it leans first,
 * else the other, and keeps to that side (`held`) until it walks free, so a chaser goes round a lone tree instead of
 * swaying in front of it. Into a corner, slantwise, it stays put. Returns the side it stepped, or 0.
 */
function walk(map: WorldMap, pos: Vec2, dx: number, dz: number, held: number): number {
  const fromX = pos.x, fromZ = pos.z, want = Math.hypot(dx, dz);
  moveWalker(map, pos, dx, dz);
  const left = want - Math.hypot(pos.x - fromX, pos.z - fromZ);
  const alongX = Math.abs(dx) >= Math.abs(dz), major = alongX ? dx : dz, minor = alongX ? dz : dx;
  if (want < 1e-9 || left <= want * (1 - STUCK_SHARE) || Math.abs(minor) >= Math.abs(major) * STUCK_SHARE) return 0;
  const first = held || Math.sign(minor) || 1;
  for (const side of [first, -first]) {
    const x = pos.x, z = pos.z;
    moveWalker(map, pos, alongX ? 0 : left * side, alongX ? left * side : 0);
    if (pos.x !== x || pos.z !== z) return side;
  }
  return 0;
}

/**
 * `walk`, kept out of the pads' rings: a step that would end nearer a pad, inside its ring, keeps only its part
 * round the ring (so a chaser slides round it rather than pressing on its edge), else it stands. One already inside
 * may still walk out.
 */
function walkOutsideRings(map: WorldMap, pads: readonly Vec2[], pos: Vec2, dx: number, dz: number, held: number) {
  const fromX = pos.x, fromZ = pos.z, before = padDist(pads, pos);
  const side = walk(map, pos, dx, dz, held);
  const after = padDist(pads, pos);
  if (after >= PAD_RING || after >= before) return side;
  pos.x = fromX;
  pos.z = fromZ;
  const pad = nearestPad(pads, pos)!;
  const ox = fromX - pad.x, oz = fromZ - pad.z, out = Math.hypot(ox, oz);
  if (out < 1e-9) return 0;
  const along = (dx * -oz + dz * ox) / out; // the part of the step round the ring
  const tx = (-oz / out) * along, tz = (ox / out) * along;
  walk(map, pos, tx, tz, 0);
  const round = padDist(pads, pos);
  if (round < PAD_RING && round < before) { pos.x = fromX; pos.z = fromZ; }
  return 0;
}

export function moveSystem(ctx: OverworldContext): System {
  const detours = new Map<Entity, number>();
  return (world, dt) => {
    const pads = padsIn(world);
    for (const [e, pos, actor] of world.query(OverworldPos, OverworldActor)) {
      if (world.has(e, Asleep)) continue;
      const side = walkOutsideRings(ctx.map.layout, pads, pos, actor.vx * dt, actor.vz * dt, detours.get(e) ?? 0);
      if (side) detours.set(e, side);
      else detours.delete(e);
      faceToward(actor, actor.vx);
    }
  };
}
