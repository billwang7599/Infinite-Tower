import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ArenaScene } from "../../battle/scene.js";
import type { MapLight } from "../../sky/sky.js";
import { puffTexture } from "../../textures.js";
import type { ArenaLookDef } from "../index.js";
import { rubble } from "../dressing.js";
import { arenaPaint, placeArenaModels } from "../models.js";
import { arenaGrowth } from "../plants.js";
import { lookRoot, settle } from "../parts.js";
import { patchy, rimmed, slabs } from "../floors.js";
import { tone } from "../ramps.js";
import { farHills, GROUND_TILE_M, raisedGround, stage } from "../stage.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import { LANTERN_M, LANTERNS_RAD, quarryLayout, TERRACE } from "./layout.js";
import { BEDS, layStrata } from "./strata.js";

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

/** The cut steps' sand-coloured bed, the most of what's in view. */
const WALL = tone("quarryStone", 0.9).multiply(new Color3(...BEDS[1]!));

/** By moonlight the sandstone goes toward slate: as brown as by day, the greatsword Kobold's hide was lost against it. */
const MOONLIT_WALL = new Color3(0.86, 0.945, 1.07);

/** Dark rock just behind the cut steps' blocks, so no sky or far hill shows as a white slit in a joint. */
function bedrock(ctx: ArenaScene, root: TransformNode, radius: number): void {
  const scale = radius / TERRACE.modelRadius, shape: Vector3[] = [];
  for (let k = 0; k < TERRACE.steps; k++) {
    const r = (TERRACE.modelRadius + TERRACE.fromM + k * TERRACE.stepM + 0.5) * scale;
    shape.push(new Vector3(r, (k * TERRACE.riseM - 0.3) * scale, 0), new Vector3(r, ((k + 1) * TERRACE.riseM - 0.3) * scale, 0));
  }
  const mesh = MeshBuilder.CreateLathe("quarry-bedrock", { shape, tessellation: 60, sideOrientation: Mesh.DOUBLESIDE }, ctx.scene);
  const c = tone("quarryStone", 2).scale(0.42), colors: number[] = [];
  for (let i = 0; i < mesh.getTotalVertices(); i++) colors.push(c.r, c.g, c.b, 1);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
  mesh.material = arenaPaint(ctx.scene);
  mesh.isPickable = false;
  mesh.parent = root;
}

/**
 * An old quarry in hazy ochre light: a floor of long cut slabs worn pale, a shelf of stacked stone, a cart, lanterns
 * and the treadwheel crane, and behind them great cut steps rising to a rim of pines: built to a giant's scale.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "quarry");
  const ground = patchy("quarryStone", 1.45, 1.75, 13, 3, GROUND_TILE_M / 3);
  const groundMat = stage(ctx, root, own, radius, { floor: rimmed(radius, slabs(radius), ground, 14), ground,
    stone: { wall: WALL, wallAtNight: MOONLIT_WALL, paved: "all" } });
  const scale = radius / TERRACE.modelRadius, topY = TERRACE.steps * TERRACE.riseM * scale;
  raisedGround(ctx, root, groundMat, topY);
  farHills(ctx, root, { ramp: "pine", tone: 1.3, fromM: radius + 70, toM: radius + 94, heightM: 9, seed: 13, baseY: topY });
  bedrock(ctx, root, radius);
  arenaGrowth(ctx, root, ground, [
    { kind: "dryTuft", from: radius + 0.6, to: radius + 4, size: 1.6, density: 0.8, clumpM: 0.9, seed: 44 },
  ]);
  void placeArenaModels(ctx, root, quarryLayout(radius), { "arena-quarry-terrace": layStrata });
  rubble(ctx, root, { count: 150, from: radius + 0.7, to: radius + 3.8, drift: 1.5, size: [0.12, 0.5],
    colors: [["quarryStone", 0.7, 1.5], ["quarryStone", 1.4, 2], ["wildStone", 0.8, 1.4]], seed: 43 });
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
  env: ARENA_MOODS.quarry,
  floor: tone("quarryStone", 1.3),
  lights,
  build,
};
