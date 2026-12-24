import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { modelFrom } from "../models/load.js";
import { preloadTreePictures } from "./treeMaterials.js";
import { TREES, treeUrl, type TreeName } from "./treeCatalog.js";

/** A tree's shapes, kept out of the scene: its bark and leaves drawn finely, and the fewer, bigger ones for further
 * off and for its shadow. A bare tree has no leaves. */
export interface TreeModel {
  full: { bark: Mesh; leaves: Mesh | null };
  mid: { bark: Mesh; leaves: Mesh | null };
  /** Metres: how far it reaches from its trunk, and its height. */
  size: { halfWidthM: number; heightM: number };
}

export async function treeFrom(scene: Scene, source: string | Uint8Array): Promise<TreeModel> {
  const parts = new Map((await modelFrom(scene, source)).map((m) => [m.name, m]));
  const part = (name: string) => parts.get(name) ?? null, full = part("bark-full"), mid = part("bark-mid");
  if (!full || !mid) throw new Error("a tree needs its bark");
  const size = { halfWidthM: 0, heightM: 0 };
  for (const mesh of parts.values()) {
    const { minimum: min, maximum: max } = mesh.getBoundingInfo().boundingBox;
    size.halfWidthM = Math.max(size.halfWidthM, -min.x, max.x, -min.z, max.z);
    size.heightM = Math.max(size.heightM, max.y);
    mesh.hasVertexAlpha = false;
  }
  return { full: { bark: full, leaves: part("leaves-full") }, mid: { bark: mid, leaves: part("leaves-mid") }, size };
}

const loaded = new WeakMap<Scene, Map<TreeName, Promise<TreeModel>>>(), ready = new WeakMap<Scene, Map<TreeName, TreeModel>>();

/** The trees that are in now; it fills as more come. */
export function treesReady(scene: Scene): ReadonlyMap<TreeName, TreeModel> {
  return readyOf(scene);
}

function readyOf(scene: Scene): Map<TreeName, TreeModel> {
  let own = ready.get(scene);
  if (!own) ready.set(scene, own = new Map());
  return own;
}

/** Starts loading every tree and its pictures, so the first fight that shows them has them. */
export function preloadTrees(scene: Scene): void {
  preloadTreePictures(scene);
  for (const name of TREES) void loadTree(scene, name).catch(() => {});
}

/** A tree's model, loaded once a scene. */
export function loadTree(scene: Scene, name: TreeName): Promise<TreeModel> {
  let own = loaded.get(scene);
  if (!own) loaded.set(scene, own = new Map());
  let tree = own.get(name);
  if (!tree) {
    tree = treeFrom(scene, treeUrl(import.meta.env?.BASE_URL ?? "/", `${name}.glb`)).then((t) => {
      readyOf(scene).set(name, t);
      return t;
    });
    own.set(name, tree);
  }
  return tree;
}

/** Every tree that's in by `timeoutMs`; one that fails is left out, and its sprite drawn instead. */
export async function loadTrees(
  scene: Scene, timeoutMs: number, load: (scene: Scene, name: TreeName) => Promise<TreeModel> = loadTree,
): Promise<Map<TreeName, TreeModel>> {
  const trees = new Map<TreeName, TreeModel>();
  const all = Promise.all(TREES.map((name) => load(scene, name).then((t) => { trees.set(name, t); }, () => {})));
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([all, new Promise((done) => { timer = setTimeout(done, timeoutMs); })]);
  clearTimeout(timer);
  return new Map(trees);
}
