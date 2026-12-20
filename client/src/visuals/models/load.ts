import {
  Color3, LoadAssetContainerAsync, Matrix, Mesh, Quaternion, StandardMaterial, Vector3, type Scene, type TransformNode,
} from "@babylonjs/core";
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic";
import type { ArenaScene } from "../battle/scene.js";
import type { Rgb } from "../toon/tone.js";
import { modelUrl, MODELS, type ModelName } from "./catalog.js";
import { finishOf } from "./finish.js";
import type { PropSpot } from "./place.js";

/** A loaded model: one mesh a material, each with the file's own placing baked in, kept out of the scene. */
type Model = Mesh[];

const loaded = new WeakMap<Scene, Map<ModelName, Promise<Model>>>();
const finishes = new WeakMap<Scene, Map<string, StandardMaterial>>();
let registered = false;

/** Starts loading every model, so the first fight that shows them has them. */
export function preloadModels(scene: Scene): void {
  for (const name of MODELS) void loadModel(scene, name).catch(() => {});
}

/** A model, loaded once a scene. */
export function loadModel(scene: Scene, name: ModelName): Promise<Model> {
  let models = loaded.get(scene);
  if (!models) loaded.set(scene, models = new Map());
  let model = models.get(name);
  if (!model) {
    model = readModel(scene, name);
    models.set(name, model);
  }
  return model;
}

const readModel = (scene: Scene, name: ModelName): Promise<Model> =>
  modelFrom(scene, modelUrl(import.meta.env?.BASE_URL ?? "/", name));

/** A model from a GLB's address or its bytes. */
export async function modelFrom(scene: Scene, source: string | Uint8Array): Promise<Model> {
  if (!registered) {
    registerBuiltInLoaders();
    registered = true;
  }
  const container = await LoadAssetContainerAsync(source, scene, { pluginExtension: ".glb" });
  const parts: Model = [];
  for (const mesh of container.meshes) {
    if (!(mesh instanceof Mesh) || mesh.getTotalVertices() === 0) continue;
    // Bake the file's placing (glTF's right-handed root, a mirror) into the vertices. glTF's counter-clockwise faces
    // come out of the mirror clockwise, Babylon's own front; the bake flips faces where it mirrors, so flip them back.
    // (Backwards faces would draw a model's inside, and its outline hull over it.)
    const world = mesh.computeWorldMatrix(true).clone();
    mesh.parent = null;
    mesh.position.setAll(0);
    mesh.rotationQuaternion = Quaternion.Identity();
    mesh.scaling.setAll(1);
    mesh.bakeTransformIntoVertices(world);
    if (world.determinant() < 0) mesh.flipFaces();
    mesh.material = mesh.material && finishFor(scene, mesh.material);
    parts.push(mesh);
  }
  return parts;
}

/** The game's plain material for a glTF one, shared by name across models (one "rock-stone", one outline). */
function finishFor(scene: Scene, source: { name: string }): StandardMaterial {
  let byName = finishes.get(scene);
  if (!byName) finishes.set(scene, byName = new Map());
  const kept = byName.get(source.name);
  if (kept) return kept;
  const pbr = source as { albedoColor?: Color3; emissiveColor?: Color3 };
  const finish = finishOf(source.name, pbr.albedoColor ?? Color3.Gray(), pbr.emissiveColor ?? Color3.Black());
  const m = new StandardMaterial(source.name, scene);
  m.diffuseColor = color(finish.diffuse);
  m.emissiveColor = color(finish.emissive);
  m.specularColor = Color3.Black();
  m.disableLighting = finish.glow;
  byName.set(source.name, m);
  return m;
}

const color = ({ r, g, b }: Rgb) => new Color3(r, g, b);
const SCALE = new Vector3(), AT = new Vector3(), TURN = new Quaternion();

/**
 * A model standing at each spot under `root`, as decoration only (no physics, nothing to pick), cel shaded and
 * outlined like the fighters. Drawn once it has loaded; nothing if the root has gone by then, or it fails to load.
 */
export async function placeModel(
  ctx: ArenaScene, root: TransformNode, name: ModelName, spots: readonly PropSpot[], castShadows = true,
  load: (scene: Scene, name: ModelName) => Promise<Model> = loadModel,
): Promise<void> {
  if (spots.length === 0) return;
  let model: Model;
  try {
    model = await load(ctx.scene, name);
  } catch (error) {
    // A missing model leaves its spots empty; the arena is whole without it.
    if (typeof window !== "undefined") console.warn(`model ${name} didn't load`, error);
    return;
  }
  if (root.isDisposed()) return;
  const matrices = new Float32Array(16 * spots.length);
  spots.forEach(({ x, z, scale, yaw }, i) => {
    Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, TURN);
    Matrix.ComposeToRef(SCALE.setAll(scale), TURN, AT.set(x, 0, z), Matrix.Identity()).copyToArray(matrices, 16 * i);
  });
  for (const part of model) {
    const mesh = part.clone(`${name}-${part.name}`, root);
    // Thin instances live on the geometry, which a clone shares with the kept model.
    mesh.makeGeometryUnique();
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.thinInstanceSetBuffer("matrix", matrices.slice(), 16, true);
    mesh.thinInstanceRefreshBoundingInfo();
    const hull = ctx.toon?.(mesh);
    if (hull) {
      hull.thinInstanceSetBuffer("matrix", matrices.slice(), 16, true);
      hull.thinInstanceRefreshBoundingInfo();
      hull.freezeWorldMatrix();
    }
    if (castShadows && !(mesh.material as StandardMaterial | null)?.disableLighting) ctx.sky.castShadows(mesh);
    mesh.freezeWorldMatrix();
  }
}
