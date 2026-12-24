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
import { crownIn } from "./crowns.js";
import { landCost } from "./landTier.js";
import { courseSkinIn } from "./courseSkin.js";
import { FLOOR_ON } from "./floorFlag.js";
import { pixelSkinIn } from "./pixelSkin.js";
import { holeIn } from "./holePlugin.js";
import {
  hidingModels, MODEL_PROPS, modelBlock, modelProps, smithySpots, SMOOTH_MODEL_PROPS, type ModelSize,
} from "./sceneryModels.js";
import { SMOOTH_MODEL_TONE, SMOOTH_ON } from "./smooth.js";
import type { Ledge, Prop, Scenery } from "./scenery.js";
import { wholeRuns } from "./town.js";

/** The overworld's loaded models and its cel look, ready for chunks to draw at once. */
export interface SceneryModels {
  parts: ReadonlyMap<ModelName, Model>;
  toon: ToonMesh | null;
  /** The trees' sizes, for those that open the walker's hole. */
  hiding: ReadonlyMap<ModelName, ModelSize>;
  /** The parts drawn coarser from afar and for shadows (models/coarse.ts), by the part they stand in for. */
  coarse?: ReadonlyMap<Mesh, Mesh>;
}

/** A chunk's trees of one model: its parts, opened round the walker together, and where each tree stands. */
export interface HidingTrees { parts: Mesh[]; blocks: Ledge[] }

const HIDING = new Set([...hidingModels(MODEL_PROPS), ...hidingModels(SMOOTH_MODEL_PROPS)]);

/** A model's reach from its middle and its height, in metres, from its parts (their placing baked in on load). */
function sizeOf(model: Model): ModelSize {
  let halfWidthM = 0, heightM = 0;
  for (const part of model) {
    const { minimum: min, maximum: max } = part.getBoundingInfo().boundingBox;
    halfWidthM = Math.max(halfWidthM, -min.x, max.x, -min.z, max.z);
    heightM = Math.max(heightM, max.y);
  }
  return { halfWidthM, heightM };
}

/** Past this, chunks are built with the sprites instead of waiting on a model. */
const LOAD_TIMEOUT_MS = 5000;

const NAMES: readonly ModelName[] = [
  ...new Set([
    ...Object.values(MODEL_PROPS).flatMap((p) => p.models),
    ...SMOOTH_ON ? Object.values(SMOOTH_MODEL_PROPS).flatMap((p) => p.models) : [],
    "forge", "anvil",
  ] as ModelName[]),
];

export async function loadSceneryModels(scene: Scene): Promise<SceneryModels> {
  const parts = await loadModels(scene, NAMES, LOAD_TIMEOUT_MS);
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
  if (landCost().crowns) {
    for (const model of parts.values()) for (const part of model) if (part.material) crownIn(part.material as StandardMaterial);
  }
  return { parts, toon: TOON_ON ? makeToon(scene, () => 1) : null, hiding: hidingTrees(parts), coarse: coarseParts(parts) };
}

/** Of the painted trees and rocks: by far the most triangles on the land, drawn again for depth and for shadows. */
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
 * The loaded trees' sizes, their materials made to open the walker's hole as buildings' do: the plugin is on from the
 * start (no shader built while walking), and a tree drawn shut is drawn exactly as before.
 */
export function hidingTrees(parts: ReadonlyMap<ModelName, Model>): Map<ModelName, ModelSize> {
  const hiding = new Map<ModelName, ModelSize>();
  for (const [name, model] of parts) {
    if (!HIDING.has(name)) continue;
    hiding.set(name, sizeOf(model));
    for (const part of model) if (part.material && !(part.material as StandardMaterial).disableLighting) holeIn(part.material);
  }
  return hiding;
}

/**
 * A chunk's trees, rocks and smithy drawn as models under `root`, where they've loaded: what's left of its scenery
 * and props to draw the old way, and the model parts that cast shadows. `fine`: parts for near, whose `coarse` twins
 * cast for them and stand in for them from afar.
 */
export function drawSceneryModels(
  models: SceneryModels | null, map: WorldMap, chunk: Rect, scenery: Scenery, props: readonly Prop[],
  root: TransformNode, smooth = false,
): { scenery: Scenery; sprites: Prop[]; lit: Mesh[]; hiding: HidingTrees[]; fine: Mesh[]; coarse: Mesh[] } {
  if (!models) return { scenery, sprites: [...props], lit: [], hiding: [], fine: [], coarse: [] };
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
  const lit: Mesh[] = [], hiding: HidingTrees[] = [], fine: Mesh[] = [], coarse: Mesh[] = [];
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
    const parts = [...whole, ...near];
    const size = models.hiding.get(name);
    if (size) hiding.push({ parts, blocks: spots.map((spot) => modelBlock(spot, size)) });
  }
  return { scenery: { ledges: kept.ledges, props: [] }, sprites: split.sprites, lit, hiding, fine, coarse };
}
