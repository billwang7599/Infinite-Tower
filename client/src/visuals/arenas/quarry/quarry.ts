import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ArenaScene } from "../../battle/scene.js";
import type { MapLight } from "../../sky/sky.js";
import { puffTexture } from "../../textures.js";
import type { ArenaLookDef } from "../index.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, settle } from "../parts.js";
import { patchy, rimmed, slabs, warmed } from "../floors.js";
import { tone } from "../ramps.js";
import { farHills, GROUND_TILE_M, raisedGround, stage } from "../stage.js";
import { MOODS } from "../../mood/moods.js";
import { LANTERN_M, LANTERNS_RAD, quarryLayout, TERRACE } from "./layout.js";

const DUST = { perSec: 7, lifeS: [6, 11], sizeM: [0.5, 1.6], driftMps: 0.35 } as const;

function dust(scene: Scene, root: TransformNode, radius: number): void {
  const system = new ParticleSystem("quarry-dust", 90, scene);
  system.particleTexture = puffTexture(scene);
  system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  system.emitter = Vector3.Zero();
  system.createBoxEmitter(
    new Vector3(-DUST.driftMps, 0.02, -DUST.driftMps), new Vector3(DUST.driftMps, 0.12, DUST.driftMps),
    new Vector3(-radius, 0.1, -radius), new Vector3(radius, 2.5, radius),
  );
  const pale = tone("paleStone", 0.5);
  system.color1 = new Color4(pale.r, pale.g, pale.b, 0.14);
  system.color2 = new Color4(pale.r * 0.9, pale.g * 0.9, pale.b * 0.9, 0.08);
  system.colorDead = new Color4(pale.r * 0.9, pale.g * 0.9, pale.b * 0.9, 0);
  [system.minSize, system.maxSize] = DUST.sizeM;
  [system.minLifeTime, system.maxLifeTime] = DUST.lifeS;
  system.emitRate = DUST.perSec;
  system.updateSpeed = 1 / 60;
  system.preWarmCycles = 600;
  system.start();
  root.onDisposeObservable.addOnce(() => system.dispose());
}

/**
 * An old quarry in hazy ochre light: a floor of long cut slabs worn pale, a shelf of stacked stone, a cart, lanterns
 * and the treadwheel crane, and behind them great cut steps rising to a rim of pines: built to a giant's scale.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "quarry");
  // Turned toward orange like the slabs, so the floor's rim melts into ground of the same warmth.
  const sand = patchy("quarryStone", 1.45, 1.75, 13, 3, GROUND_TILE_M / 3), ground = (x: number, z: number) => warmed(sand(x, z));
  const groundMat = stage(ctx, root, own, radius, { floor: rimmed(radius, slabs(radius), ground, 14), ground });
  const scale = radius / TERRACE.modelRadius, topY = TERRACE.steps * TERRACE.riseM * scale;
  raisedGround(ctx, root, groundMat, topY);
  farHills(ctx, root, { ramp: "pine", tone: 1.3, fromM: radius + 70, toM: radius + 94, heightM: 9, seed: 13, baseY: topY });
  void placeArenaModels(ctx, root, quarryLayout(radius));
  dust(ctx.scene, root, radius);
  return settle(ctx, root);
}

function lights(radius: number): MapLight[] {
  // At each lantern's flame: the model hangs it half a metre in from its post.
  return LANTERNS_RAD.map((a) => ({
    at: { x: Math.sin(a) * (radius + LANTERN_M), y: 1.9, z: Math.cos(a) * (radius + LANTERN_M) },
    color: new Color3(1, 0.66, 0.34), intensity: 3, rangeM: 10, flicker: 0.1,
  }));
}

export const QUARRY: ArenaLookDef = {
  env: MOODS.dust,
  floor: tone("quarryStone", 1.3),
  lights,
  build,
};
