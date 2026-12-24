/**
 * All the overworld's trees, drawn together: each frame every tree in view goes to the detail its distance asks for
 * (detail.ts), one draw a shape however many chunks they stand in. Chunks only say which trees they hold. One tree
 * hiding the walker opens the hole through all of them: it cuts only what's round the walker and nearer the eye.
 */
import { Frustum } from "@babylonjs/core/Maths/math.frustum.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { PropSpot } from "../models/place.js";
import { aimHole, setHoleOpen } from "../overworld/holePlugin.js";
import { easeOpen, inFaceOf, type Box } from "../overworld/hole.js";
import { anyHidesWalker, modelBlock } from "../overworld/sceneryModels.js";
import type { Ledge } from "../overworld/scenery.js";
import { SHADOW_ONLY_LAYER } from "../overworld/terrainArt.js";
import { shadesView } from "../sky/shadowCull.js";
import type { Sky } from "../sky/sky.js";
import { crowd, type Crowd } from "./crowd.js";
import { reaches, spanOf, type Detail, type Span } from "./detail.js";
import { drawnNow, standing, type Standing } from "./standing.js";
import type { TreeName } from "./treeCatalog.js";
import { treeMaterial } from "./treeMaterials.js";
import type { TreeModel } from "./treeModels.js";

export interface PlacedTree { name: TreeName; spot: PropSpot }

/** Trees this near the walker cast shadows. */
const CASTS_TILES = 30;
/** The view as trees are picked for it is a little wider than it is, for the camera's next step. */
const EDGE_TILES = 0.8;

interface Kind { trees: Standing[]; full: Crowd[]; mid: Crowd[]; cast: Crowd[] }
interface Held { at: Map<TreeName, Standing[]>; blocks: Ledge[] }

export interface Forest {
  /** The trees of a chunk (by its key), or none of them. */
  hold(key: string, trees: readonly PlacedTree[]): void;
  release(key: string): void;
  frame(dt: number, eye: Vec3, feet: Vec3): void;
  /** Every shape as it's drawn, to ready its shaders before any is in view. */
  parts(): Mesh[];
  dispose(): void;
}

export function createForest(scene: Scene, models: ReadonlyMap<TreeName, TreeModel>, sky: Pick<Sky, "castShadows">): Forest {
  const root = new TransformNode("forest", scene), kinds = new Map<TreeName, Kind>(), held = new Map<string, Held>();
  const span = (d: Detail) => () => spanOf(d, reaches());
  const made = (d: "full" | "mid") => ({ bark: treeMaterial(scene, "bark", d, span(d)), leaves: treeMaterial(scene, "leaves", d, span(d)) });
  const materials = { full: made("full"), mid: made("mid") };
  for (const [name, model] of models) {
    const drawn = (d: "full" | "mid", as: string) => (["bark", "leaves"] as const).flatMap((part) => {
      const shape = model[d][part];
      return shape ? [crowd(shape, `${as}-${name}-${part}`, materials[d][part], root)] : [];
    });
    const kind: Kind = { trees: [], full: drawn("full", "trees-full"), mid: drawn("mid", "trees-mid"), cast: drawn("mid", "trees-cast") };
    for (const { mesh } of kind.cast) {
      mesh.layerMask = SHADOW_ONLY_LAYER;
      sky.castShadows(mesh, "direct");
    }
    kinds.set(name, kind);
  }
  let stale = false, open = 0, blocks: Ledge[] = [], boxes: Box[] = [];
  const settle = () => {
    stale = false;
    for (const [name, kind] of kinds) kind.trees = [...held.values()].flatMap((h) => h.at.get(name) ?? []);
    blocks = [...held.values()].flatMap((h) => h.blocks);
    boxes = blocks.map(({ rect: { x, z, w, h }, topY }) => ({ min: { x, y: 0, z }, max: { x: x + w, y: topY, z: z + h } }));
  };
  const viewSides = () => {
    const camera = scene.activeCamera;
    return camera ? Frustum.GetPlanes(camera.getTransformationMatrix()) : null;
  };
  return {
    hold(key, trees) {
      const at = new Map<TreeName, Standing[]>(), around: Ledge[] = [];
      for (const { name, spot } of trees) {
        const model = models.get(name);
        if (!model) continue;
        at.set(name, [...at.get(name) ?? [], standing(spot, model.size)]);
        around.push(modelBlock(spot, model.size));
      }
      held.set(key, { at, blocks: around });
      stale = true;
    },
    release(key) {
      if (held.delete(key)) stale = true;
    },
    frame(dt, eye, feet) {
      if (stale) settle();
      const sides = viewSides(), toSun = sunWay(scene), r = reaches();
      const seen = ({ centre: c, radius }: Standing) => !sides || sides.every(({ normal: n, d }) =>
        n.x * c.x + n.y * c.y + n.z * c.z + d > -radius - EDGE_TILES);
      const shades = ({ centre, radius }: Standing) => !sides || shadesView(sides, centre, radius + EDGE_TILES, toSun);
      const full = spanOf("full", r), mid = spanOf("mid", r), near: Span = { in: -1, whole: 0, out: CASTS_TILES, gone: CASTS_TILES };
      for (const kind of kinds.values()) {
        const show = (crowds: Crowd[], s: Span, from: Vec3, test: (t: Standing) => boolean) => {
          const now = drawnNow(kind.trees, from, s, test);
          for (const c of crowds) c.show(now);
        };
        show(kind.full, full, eye, seen);
        show(kind.mid, mid, eye, seen);
        show(kind.cast, near, feet, shades);
      }
      aimHole(eye, feet);
      open = easeOpen(open, anyHidesWalker(blocks, eye, feet) ? 1 : 0, dt);
      const inFace = boxes.some((b) => inFaceOf(b, eye)) ? 1 : 0;
      for (const kind of kinds.values()) for (const { mesh } of [...kind.full, ...kind.mid]) setHoleOpen(mesh, open, 0, inFace);
    },
    parts: () => [...kinds.values()].flatMap((k) => [...k.full, ...k.mid]).map((c) => c.mesh),
    dispose() {
      root.dispose(false, false);
      for (const { bark, leaves } of Object.values(materials)) { bark.dispose(); leaves.dispose(); }
    },
  };
}

/** The unit way to the sun, or the moon. */
function sunWay(scene: Scene): Vec3 {
  const d = (scene.getLightByName("sky-body") as { direction?: Vec3 } | null)?.direction ?? { x: 0, y: -1, z: 0 };
  const n = Math.hypot(d.x, d.y, d.z) || 1;
  return { x: -d.x / n, y: -d.y / n, z: -d.z / n };
}
