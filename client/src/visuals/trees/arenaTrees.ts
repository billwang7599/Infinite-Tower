/**
 * The trees round a fight: they never move and the camera stays in the ring, so each is drawn at one detail for good, by
 * how far out it stands. Pictures for the furthest, no change-over and no hole.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ownOutline } from "../battle/pixel.js";
import type { ArenaScene } from "../battle/scene.js";
import type { PropSpot } from "../models/place.js";
import { setBladeFrame } from "../overworld/bladeMaterial.js";
import { landCost } from "../overworld/landTier.js";
import { SHADOW_ONLY_LAYER } from "../overworld/terrainArt.js";
import { quality, type ByTier } from "../quality.js";
import { crowd } from "./crowd.js";
import { EVERYWHERE, type Detail } from "./detail.js";
import { farTreesMesh, hasFar } from "./farTrees.js";
import { standing } from "./standing.js";
import type { TreeName } from "./treeCatalog.js";
import { treeMaterial } from "./treeMaterials.js";
import { clearSpace, type TreePart } from "./treePlugin.js";
import { loadTree, treesReady, type TreeModel } from "./treeModels.js";

export interface ArenaTree { name: TreeName; spot: PropSpot; shadow: boolean }

/** Metres from the ring's middle to where the middling trees and the pictures start. */
const FROM: ByTier<{ mid: number; far: number }> = {
  low: { mid: 0, far: 34 }, medium: { mid: 24, far: 44 }, high: { mid: 29, far: 56 }, ultra: { mid: 40, far: 70 },
};

export function arenaDetail({ name, spot }: Pick<ArenaTree, "name" | "spot">, { mid, far } = quality.pick(FROM)): Detail {
  const out = Math.hypot(spot.x, spot.z);
  return out >= far && hasFar(name) ? "far" : out >= mid ? "mid" : "full";
}

const looks = new WeakMap<Scene, Map<TreePart, StandardMaterial>>();

/** One material a part, kept between fights. */
function arenaLook(scene: Scene, part: TreePart): StandardMaterial {
  let own = looks.get(scene);
  if (!own) looks.set(scene, own = new Map());
  let m = own.get(part);
  if (!m) {
    own.set(part, m = treeMaterial(scene, part, "arena", () => EVERYWHERE, "arena"));
    // The world has no outlines (the style sheet): the pixel post's depth outline passes over it.
    ownOutline(m);
  }
  return m;
}

/** At once if they've loaded, so the fight's shaders are readied with them; drawn once they have, else. */
export function placeArenaTrees(ctx: ArenaScene, root: TransformNode, trees: readonly ArenaTree[]): void {
  if (trees.length === 0) return;
  const names = [...new Set(trees.map((t) => t.name))], ready = treesReady(ctx.scene);
  if (names.every((n) => ready.has(n))) return draw(ctx, root, trees, ready);
  void Promise.allSettled(names.map((n) => loadTree(ctx.scene, n))).then(() => {
    if (!root.isDisposed()) draw(ctx, root, trees, ready);
  });
}

function draw(ctx: ArenaScene, root: TransformNode, trees: readonly ArenaTree[], models: ReadonlyMap<TreeName, TreeModel>): void {
  const { scene, camera, sky } = ctx, far = trees.filter((t) => arenaDetail(t) === "far");
  const pictures = farTreesMesh(scene, "far-trees-arena", arenaLook(scene, "far"), far);
  if (pictures) pictures.parent = root;
  for (const name of new Set(trees.map((t) => t.name))) {
    const model = models.get(name), own = trees.filter((t) => t.name === name);
    if (!model) continue;
    for (const part of ["bark", "leaves"] as const) {
      const put = (detail: "full" | "mid", as: string, of: readonly ArenaTree[]) => {
        const shape = model[detail][part];
        if (!shape || of.length === 0) return null;
        const c = crowd(shape, `${as}-${name}-${part}`, arenaLook(scene, part), root);
        c.show(of.map((t) => standing(t.spot, model.size)));
        return c.mesh;
      };
      for (const detail of ["full", "mid"] as const) put(detail, `trees-${detail}`, own.filter((t) => arenaDetail(t) === detail));
      const caster = put("mid", "trees-cast", own.filter((t) => t.shadow));
      if (!caster) continue;
      caster.layerMask = SHADOW_ONLY_LAYER;
      sky.castShadows(caster);
    }
  }
  // The wind, the sun and the eye: a bare arena has no grass to keep them up.
  const keep = scene.onBeforeRenderObservable.add(() => {
    clearSpace.tiles = 0;
    setBladeFrame(scene, camera.globalPosition, landCost().bladeFadeTiles * 1.5, []);
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(keep));
}
