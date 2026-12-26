import { Body, type Entity, type World } from "@infinite-tower/shared";
import { RALLY } from "@infinite-tower/shared/fight";
import { react } from "./clips/reactions.js";
import { fxNow } from "./fx/tier.js";
import { CONTACT_LOOKS } from "./fx/recipes.js";
import { hold, meeting } from "./impact.js";
import type { ArenaScene } from "./scene.js";

/**
 * Two heavies grinding (rally.ts): both blades held where they met for the grind's split second, sparks and a cold
 * ring between them, both guards driven back as they slide apart. Drawing only: the fight runs on.
 */
export function grinding(scene: ArenaScene, world: World, a: Entity, b: Entity): void {
  const lockedMs = RALLY.grindTime * 1000 - CONTACT_LOOKS.clash.holdMs;
  for (const e of [a, b]) {
    hold(scene, e, "clash", lockedMs);
    react(scene, e, "pushed", RALLY.grindTime + RALLY.slideTime);
  }
  const at = meeting(world.require(a, Body).pos, world.require(b, Body).pos);
  if (fxNow().contact) {
    scene.skills.fx.contact("clash", at, { x: 0, y: 1, z: 0 });
    scene.skills.fx.contact("parry", at, null);
  } else scene.skills.bursts.sparks(at);
}
