import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { isSolid, type Rect, type WorldMap } from "@infinite-tower/shared";
import { isPainted, type ModelName } from "../models/catalog.js";
import { coarsePart } from "../models/coarse.js";
import { instanceModel, loadModels, type Model } from "../models/load.js";
import type { PropSpot } from "../models/place.js";
import { TOON_ON } from "../toon/flag.js";
import { makeToon, type ToonMesh } from "../toon/fighters.js";
import { courseSkinIn } from "./courseSkin.js";
import { FLOOR_ON } from "./floorFlag.js";
import { pixelSkinIn } from "./pixelSkin.js";
import { MODEL_PROPS, modelProps, smithySpots, SMOOTH_MODEL_PROPS, type PropModel } from "./sceneryModels.js";
import type { PlacedTree } from "../trees/forest.js";
import { isTree, type TreeName } from "../trees/treeCatalog.js";
import { loadTrees, type TreeModel } from "../trees/treeModels.js";
import { SMOOTH_MODEL_TONE, SMOOTH_ON } from "./smooth.js";
import type { Prop, Scenery } from "./scenery.js";
import { wholeRuns } from "./town.js";

/** The overworld's loaded models and its cel look, ready for chunks to draw at once. */
export interface SceneryModels {
  parts: ReadonlyMap<ModelName, Model>;
  toon: ToonMesh | null;
  trees: ReadonlyMap<TreeName, TreeModel>;
  /** The parts drawn coarser from afar and for shadows (models/coarse.ts), by the part they stand in for. */
  coarse?: ReadonlyMap<Mesh, Mesh>;
}

/** Past this, chunks are built with the sprites instead of waiting on a model. */
const LOAD_TIMEOUT_MS = 5000;

const NAMES: readonly ModelName[] = [
  ...new Set([
    ...Object.values(MODEL_PROPS).flatMap((p) => p.models.filter((m) => !isTree(m))),
    ...SMOOTH_ON ? Object.values(SMOOTH_MODEL_PROPS).flatMap((p) => p.models.filter((m) => !isTree(m))) : [],
    "forge", "anvil",
  ] as ModelName[]),
];

export async function loadSceneryModels(scene: Scene): Promise<SceneryModels> {
  const [parts, trees] = await Promise.all([loadModels(scene, NAMES, LOAD_TIMEOUT_MS), loadTrees(scene, LOAD_TIMEOUT_MS)]);
  for (const [name, model] of parts) {
    for (const part of model) {
      if (!part.material) continue;
      // Painted in vertex colours: the material only sets how much of the paint the light takes, and no pixels go
      // over it.
      if (isPainted(name)) (part.material as StandardMaterial).diffuseColor.setAll(SMOOTH_MODEL_TONE);
      else if (SMOOTH_ON) courseSkinIn(part.material as StandardMaterial);
      else if (FLOOR_ON) pixelSkinIn(part.material as StandardMaterial);
    }
  }
  return { parts, toon: TOON_ON ? makeToon(scene, () => 1) : null, trees, coarse: coarseParts(parts) };
}

/** Of the painted rocks: by far the most triangles on the land, drawn again for depth and for shadows. */
export function coarseParts(parts: ReadonlyMap<ModelName, Model>): Map<Mesh, Mesh> {
  const coarse = new Map<Mesh, Mesh>();
  for (const [name, model] of parts) {
    if (!isPainted(name)) continue;
    for (const part of model) {
      const made = coarsePart(part);
      if (made) coarse.set(part, made);
    }
  }
  return coarse;
}

/**
 * A chunk's rocks and smithy drawn as models under `root`, where they've loaded, and its trees for the forest to draw
 * (trees/forest.ts): what's left of its scenery and props to draw the old way, and the model parts that cast shadows. `fine`: parts for near, whose `coarse` twins
 * cast for them and stand in for them from afar.
 */
export function drawSceneryModels(
  models: SceneryModels | null, map: WorldMap, chunk: Rect, scenery: Scenery, props: readonly Prop[],
  root: TransformNode, smooth = false,
): { scenery: Scenery; sprites: Prop[]; lit: Mesh[]; trees: PlacedTree[]; fine: Mesh[]; coarse: Mesh[] } {
  if (!models) return { scenery, sprites: [...props], lit: [], trees: [], fine: [], coarse: [] };
  const has = (name: PropModel) => (isTree(name) ? models.trees.has(name) : models.parts.has(name));
  const placed = new Map<ModelName, PropSpot[]>();
  const put = (name: ModelName, spot: PropSpot) => placed.set(name, [...placed.get(name) ?? [], spot]);
  let kept = scenery;
  if (has("forge") && has("anvil")) {
    // The smithy's models stand in for its hearth and embers.
    kept = { ledges: scenery.ledges.filter((l) => l.look !== "hearth"), props: scenery.props.filter((p) => p.kind !== "embers") };
    for (const rect of wholeRuns(map, chunk, "forge")) for (const { name, spot } of smithySpots(rect)) put(name, spot);
  }
  const split = modelProps([...kept.props, ...props], has, (x, z) => isSolid(map, x, z), smooth ? SMOOTH_MODEL_PROPS : MODEL_PROPS);
  const trees: PlacedTree[] = [];
  for (const [name, spots] of split.models) for (const spot of spots) isTree(name) ? trees.push({ name, spot }) : put(name, spot);
  const lit: Mesh[] = [], fine: Mesh[] = [], coarse: Mesh[] = [];
  for (const [name, spots] of placed) {
    // The smooth look's models carry no outline: only characters and fighters have one.
    const toon = smooth ? null : models.toon;
    const model = models.parts.get(name)!, called = `${name}-${chunk.x},${chunk.z}`;
    const twins = models.coarse, twinned = twins ? model.filter((p) => twins.has(p)) : [];
    const whole = instanceModel(model.filter((p) => !twinned.includes(p)), root, called, spots, toon);
    const near = instanceModel(twinned, root, called, spots, toon);
    fine.push(...near);
    coarse.push(...instanceModel(twinned.map((p) => twins!.get(p)!), root, called, spots, null));
    lit.push(...whole);
  }
  return { scenery: { ledges: kept.ledges, props: [] }, sprites: split.sprites, lit, trees, fine, coarse };
}
