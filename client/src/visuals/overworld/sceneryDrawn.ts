import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { isSolid, type Rect, type WorldMap } from "@infinite-tower/shared";
import type { ModelName } from "../models/catalog.js";
import { instanceModel, loadModels, type Model } from "../models/load.js";
import type { PropSpot } from "../models/place.js";
import { TOON_ON } from "../toon/flag.js";
import { makeToon, type ToonMesh } from "../toon/fighters.js";
import { crownIn } from "./crowns.js";
import { landCost } from "./landTier.js";
import { FLOOR_ON } from "./floorFlag.js";
import { pixelSkinIn } from "./pixelSkin.js";
import { MODEL_PROPS, modelProps, smithySpots, SMOOTH_MODEL_PROPS } from "./sceneryModels.js";
import { SMOOTH_MODEL_TONE, SMOOTH_ON } from "./smooth.js";
import type { Prop, Scenery } from "./scenery.js";
import { wholeRuns } from "./town.js";

/** The overworld's loaded models and its cel look, ready for chunks to draw at once. */
export interface SceneryModels { parts: ReadonlyMap<ModelName, Model>; toon: ToonMesh | null }

/** Past this, chunks are built with the sprites instead of waiting on a model. */
const LOAD_TIMEOUT_MS = 5000;

const NAMES: readonly ModelName[] = [
  ...new Set([
    ...Object.values(MODEL_PROPS).flatMap((p) => p.models),
    ...SMOOTH_ON ? Object.values(SMOOTH_MODEL_PROPS).flatMap((p) => p.models) : [],
    "forge", "anvil",
  ] as ModelName[]),
];

/** The smooth look's own models are painted already: no pixels laid over them. */
const isSoft = (name: string) => name.startsWith("soft");

export async function loadSceneryModels(scene: Scene): Promise<SceneryModels> {
  const parts = await loadModels(scene, NAMES, LOAD_TIMEOUT_MS);
  for (const model of parts.values()) {
    for (const part of model) {
      // Painted in vertex colours: the material only sets how much of the paint the light takes.
      if (part.material && isSoft(part.material.name)) (part.material as StandardMaterial).diffuseColor.setAll(SMOOTH_MODEL_TONE);
    }
  }
  if (FLOOR_ON) {
    for (const model of parts.values()) for (const part of model) if (part.material && !isSoft(part.material.name)) pixelSkinIn(part.material as StandardMaterial);
  }
  if (landCost().crowns) {
    for (const model of parts.values()) for (const part of model) if (part.material) crownIn(part.material as StandardMaterial);
  }
  return { parts, toon: TOON_ON ? makeToon(scene, () => 1) : null };
}

/**
 * A chunk's trees, rocks and smithy drawn as models under `root`, where they've loaded: what's left of its scenery
 * and props to draw the old way, and the model parts that cast shadows.
 */
export function drawSceneryModels(
  models: SceneryModels | null, map: WorldMap, chunk: Rect, scenery: Scenery, props: readonly Prop[],
  root: TransformNode, smooth = false,
): { scenery: Scenery; sprites: Prop[]; lit: Mesh[] } {
  if (!models) return { scenery, sprites: [...props], lit: [] };
  const has = (name: ModelName) => models.parts.has(name);
  const placed = new Map<ModelName, PropSpot[]>();
  const put = (name: ModelName, spot: PropSpot) => placed.set(name, [...placed.get(name) ?? [], spot]);
  let kept = scenery;
  if (has("forge") && has("anvil")) {
    // The smithy's models stand in for its hearth and embers.
    kept = { ledges: scenery.ledges.filter((l) => l.look !== "hearth"), props: scenery.props.filter((p) => p.kind !== "embers") };
    for (const rect of wholeRuns(map, chunk, "forge")) for (const { name, spot } of smithySpots(rect)) put(name, spot);
  }
  const split = modelProps([...kept.props, ...props], has, (x, z) => isSolid(map, x, z), smooth ? SMOOTH_MODEL_PROPS : MODEL_PROPS);
  for (const [name, spots] of split.models) for (const spot of spots) put(name, spot);
  const lit: Mesh[] = [];
  for (const [name, spots] of placed) {
    // The smooth look's models carry no outline: only characters and fighters have one.
    const toon = smooth && name.includes("-soft-") ? null : models.toon;
    lit.push(...instanceModel(models.parts.get(name)!, root, `${name}-${chunk.x},${chunk.z}`, spots, toon));
  }
  return { scenery: { ledges: kept.ledges, props: [] }, sprites: split.sprites, lit };
}
