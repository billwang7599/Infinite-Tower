import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../battle/scene.js";
import { ownOutline } from "../battle/pixel.js";
import type { BladeLook } from "../regions/blades.js";
import { bladeMaterial, setBladeFrame } from "../overworld/bladeMaterial.js";
import { tuftGeometry } from "../overworld/bladeLook.js";
import { MATRIX_FLOATS, pushMatrix } from "../overworld/blades.js";
import { GROUND_LOOKS, groundIn, type GroundLook } from "../overworld/groundMaterial.js";
import { landCost } from "../overworld/landTier.js";

/** The tier's lawn density, tufts a tile (the overworld's), is this many a square metre here. */
const TUFTS_PER_M2_PER_TILE_TUFT = 0.9;
const NO_FEET: number[] = [];

/** The arena's ground and floor take the overworld's surface (groundMaterial.ts), where the tier draws it. */
export function arenaGround(materials: StandardMaterial[], look: GroundLook = GROUND_LOOKS.arena): void {
  if (!landCost().groundShader) return;
  for (const m of materials) {
    const tex = m.diffuseTexture as Texture | null, size = tex?.getSize().width || 64;
    groundIn(m, look, 1 / size);
  }
}

export interface GrassRing {
  look: BladeLook;
  /** Metres from the middle: never inside `from`, so the ring the fight is in stays clear. */
  from: number;
  to: number;
  /** Share of the tier's density. */
  density: number;
  /** Grows in clumps this many metres across instead of evenly (0: evenly). */
  clumpM?: number;
  seed: number;
}

/**
 * Grass round the arena, bending in the same wind as the overworld's: one mesh of thin instances per ring. The blades'
 * shared uniforms are kept up each frame while the arena stands.
 */
export function arenaGrass(ctx: ArenaScene, root: TransformNode, rings: GrassRing[]): void {
  const cost = landCost();
  if (cost.tuftsPerTile <= 0) return;
  const { scene, camera } = ctx;
  for (const ring of rings) {
    const rand = seededRandom(ring.seed), area = Math.PI * (ring.to ** 2 - ring.from ** 2);
    const count = Math.round(area * cost.tuftsPerTile * TUFTS_PER_M2_PER_TILE_TUFT * ring.density);
    const clumps = ring.clumpM ? Array.from({ length: Math.ceil(count / 60) }, () => spotIn(rand, ring.from, ring.to)) : [];
    const list: number[] = [];
    for (let i = 0; i < count; i++) {
      let at = spotIn(rand, ring.from, ring.to);
      if (clumps.length) {
        const c = clumps[i % clumps.length]!, r = ring.clumpM! * Math.sqrt(rand()), a = rand() * Math.PI * 2;
        at = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
        if (Math.hypot(at.x, at.z) < ring.from) continue;
      }
      pushMatrix(list, at.x, 0, at.z, rand() * Math.PI * 2, ring.look.tall ? 1.3 : 1, ring.look.heightTiles * (0.55 + 0.45 * rand()));
    }
    const mesh = new Mesh(`arena-grass-${ring.seed}`, scene);
    tuftGeometry().applyToMesh(mesh, false);
    mesh.material = bladeMaterial(scene, ring.look);
    ownOutline(mesh.material);
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.thinInstanceSetBuffer("matrix", Float32Array.from(list), MATRIX_FLOATS, true);
    mesh.thinInstanceRefreshBoundingInfo(false, false, false);
    const box = mesh.getBoundingInfo();
    box.reConstruct(box.minimum.add(new Vector3(-0.5, 0, -0.5)), box.maximum.add(new Vector3(0.5, 0.3, 0.5)));
    mesh.doNotSyncBoundingInfo = true;
  }
  const keep = scene.onBeforeRenderObservable.add(() => {
    setBladeFrame(scene, camera.globalPosition, cost.bladeFadeTiles * 1.5, NO_FEET);
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(keep));
}

function spotIn(rand: () => number, from: number, to: number): { x: number; z: number } {
  const r = Math.sqrt(from ** 2 + rand() * (to ** 2 - from ** 2)), a = rand() * Math.PI * 2;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}
