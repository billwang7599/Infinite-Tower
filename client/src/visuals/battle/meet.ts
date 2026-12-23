/**
 * A cut meeting a monster's attack (shared fight/weapons/meet.ts): the beast's head or limb knocked back and aside,
 * the cut held a beat on contact (local hit-stop, drawing only), a crack of bone and hide where they met.
 */
import { Body, type Entity, type World } from "@infinite-tower/shared";
import { fxNow } from "./fx/tier.js";
import { hold, meeting } from "./impact.js";
import type { ArenaScene } from "./scene.js";

/** How far the beast is knocked back and aside (m), and for how long it eases out (ms). */
const KNOCK_M = 0.45;
const KNOCK_MS = 260;
/** Its share sideways: knocked aside, not only back. */
const ASIDE_SHARE = 0.6;

export function metBeast(scene: ArenaScene, world: World, cutter: Entity, beast: Entity, partial: boolean): void {
  const c = world.require(cutter, Body).pos, b = world.require(beast, Body).pos;
  const dx = b.x - c.x, dz = b.z - c.z, len = Math.hypot(dx, dz) || 1, bx = dx / len, bz = dz / len;
  const knock = KNOCK_M * (partial ? 0.6 : 1);
  // Aside to the cutter's right: sideways off the line between them.
  const push = { x: (bx + -bz * ASIDE_SHARE) * knock, y: 0.06, z: (bz + bx * ASIDE_SHARE) * knock };
  hold(scene, cutter, "meet");
  hold(scene, beast, "meet");
  scene.impacts.set(beast, { ageMs: 0, push, pushMs: KNOCK_MS });
  const at = meeting(c, b);
  if (fxNow().contact) scene.skills.fx.contact("meet", { ...at, y: at.y + 0.2 }, { x: bx, y: 0.4, z: bz });
  else scene.skills.bursts.sparks(at);
}
