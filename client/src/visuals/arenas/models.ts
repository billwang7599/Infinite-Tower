import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ArenaScene } from "../battle/scene.js";
import { ownOutline } from "../battle/pixel.js";
import type { ModelName } from "../models/catalog.js";
import { srgbFromLinear } from "../models/finish.js";
import { crownInPaint } from "../overworld/crowns.js";
import { placeArenaTrees, type ArenaTree } from "../trees/arenaTrees.js";
import { isTree, type TreeName } from "../trees/treeCatalog.js";
import { isArenaPlant, placeArenaPlants, type ArenaPlant } from "./plants.js";
import { instanceModel, loadModel, type Model } from "../models/load.js";
import type { PropSpot } from "../models/place.js";

/** What a layout can place: a model, a tree (trees/) or a plant grown in code (plants.ts). */
export type ArenaThing = ModelName | TreeName | ArenaPlant;
/** One arena thing standing at one spot; `shadow: false` for what's too far or small to be worth a shadow. */
export interface Placed { name: ArenaThing; spot: PropSpot; shadow?: boolean }

/** What a place paints over a model's own colours once, as it's first loaded: its vertices, their colours and normals. */
export type Repaint = (positions: ArrayLike<number>, colors: Float32Array | number[], normals: ArrayLike<number> | null) => void;

const painted = new WeakSet<Model>();
const paints = new WeakMap<Scene, StandardMaterial>();

/**
 * The arenas' one matte material: white, so a model shows its baked vertex colours (arena_scenery.py) under the light.
 * No outline and no cel shading: the world is drawn plainly, only fighters are outlined (the style sheet).
 */
export function arenaPaint(scene: Scene): StandardMaterial {
  let m = paints.get(scene);
  if (!m || !scene.materials.includes(m)) {
    m = new StandardMaterial("arena-paint", scene);
    m.diffuseColor = Color3.White();
    m.specularColor = Color3.Black();
    // The world has no outlines (the style sheet): the pixel post's depth outline passes over it.
    ownOutline(m);
    crownInPaint(m);
    paints.set(scene, m);
  }
  return m;
}

/** glTF keeps vertex colours linear; every colour in the client is sRGB, so they're turned once a model. */
export function srgbVertexColors(model: Model, repaint?: Repaint): void {
  if (painted.has(model)) return;
  painted.add(model);
  for (const mesh of model) {
    const colors = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) continue;
    for (let i = 0; i < colors.length; i += 4) {
      const c = srgbFromLinear({ r: colors[i]!, g: colors[i + 1]!, b: colors[i + 2]! });
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
    repaint?.(mesh.getVerticesData(VertexBuffer.PositionKind)!, colors, mesh.getVerticesData(VertexBuffer.NormalKind));
    mesh.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
  }
}

/** The plants at their spots under `root` at once, and the models, painted, unoutlined, frozen; drawn once loaded, nothing if the root's gone. */
export async function placeArenaModels(
  ctx: ArenaScene, root: TransformNode, placed: readonly Placed[], repaints: Partial<Record<ModelName, Repaint>> = {},
): Promise<void> {
  placeArenaPlants(ctx, root, placed.filter((p): p is Placed & { name: ArenaPlant } => isArenaPlant(p.name)));
  const groups = new Map<string, { name: ModelName; shadow: boolean; spots: PropSpot[] }>();
  const trees: ArenaTree[] = [];
  for (const { name, spot, shadow = true } of placed) {
    if (isTree(name)) { trees.push({ name, spot, shadow }); continue; }
    if (isArenaPlant(name)) continue;
    const key = `${name}|${shadow}`;
    const group = groups.get(key) ?? { name, shadow, spots: [] };
    group.spots.push(spot);
    groups.set(key, group);
  }
  placeArenaTrees(ctx, root, trees);
  await Promise.all([...groups.values()].map(async ({ name, shadow, spots }) => {
    let model: Model;
    try {
      model = await loadModel(ctx.scene, name);
    } catch (error) {
      if (typeof window !== "undefined") console.warn(`arena model ${name} didn't load`, error);
      return;
    }
    if (root.isDisposed()) return;
    srgbVertexColors(model, repaints[name]);
    for (const mesh of instanceModel(model, root, name, spots, null)) {
      paintMesh(ctx.scene, mesh);
      if (shadow) ctx.sky.castShadows(mesh);
    }
  }));
}

function paintMesh(scene: Scene, mesh: Mesh): void {
  if (mesh.material?.name === "arena-paint") mesh.material = arenaPaint(scene);
  mesh.useVertexColors = true;
  mesh.hasVertexAlpha = false;
}
