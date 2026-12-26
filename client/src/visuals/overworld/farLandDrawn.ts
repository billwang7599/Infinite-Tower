/**
 * Draws the far land (farLand.ts): a mesh for each stretch of 4 x 4 chunks, one material for all of it, and a ring of
 * hills round the horizon. Its trees are another mesh a stretch, always whole: they fold away by themselves near you.
 * A square whose chunk is drawn whole is left out of its stretch, so the two never overlap.
 * Built a square at a time, so no frame waits on it.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CHUNK_TILES, chunkKey, distToRect, type Rect, type Vec3 } from "@infinite-tower/shared";
import type { OverworldState } from "../../modes/overworld/components.js";
import { quality, type ByTier } from "../quality.js";
import { farTreesMesh, type PlacedTree } from "../trees/farTrees.js";
import { FAR, farCell, inWorld, RANGE_ALPHA, rangeAt, rangeColor, type FarCell } from "./farLand.js";

const STRETCH_CHUNKS = 4;
/** How many of the made-up woods' trees stand. */
const WILD_SHARE: ByTier<number> = { low: 0.4, medium: 0.7, high: 1, ultra: 1 };
const RANGE = { radiusM: 520, heightM: 62, baseY: 0, parts: 96 };

interface Cell { rect: Rect; land: FarCell | null; known: boolean; whole: boolean }
interface Stretch { cells: Cell[]; mesh: Mesh | null; trees: Mesh | null; stale: "no" | "shown" | "built" }

export interface FarLand {
  /** `whole`: the chunk there (by chunkKey) is drawn by itself. */
  frame(eye: Vec3, whole: (key: string) => boolean, budgetMs: number): void;
  /** The trees past the world's edge within `tiles` of the eye, by square: no chunk holds them, and near you they're drawn whole. */
  wildNear(eye: Vec3, tiles: number): ReadonlyMap<string, readonly PlacedTree[]>;
  /** The far trees' meshes, for the walker's hole. */
  trees(): readonly Mesh[];
  dispose(): void;
}

/** `treeMaterial`: the far trees' (trees/treeMaterials.ts), the caller's to dispose of. */
export function farLand(scene: Scene, state: OverworldState, treeMaterial: Material): FarLand {
  const map = state.map!, { bounds: b } = map;
  const material = new StandardMaterial("far-land", scene);
  material.specularColor = Color3.Black();
  const stretches: Stretch[] = [], side = STRETCH_CHUNKS * CHUNK_TILES;
  for (let sx = b.x - FAR.outTiles; sx < b.x + b.w + FAR.outTiles; sx += side) {
    for (let sz = b.z - FAR.outTiles; sz < b.z + b.h + FAR.outTiles; sz += side) {
      const cells = Array.from({ length: STRETCH_CHUNKS ** 2 }, (_, i): Cell => ({
        rect: {
          x: sx + (i % STRETCH_CHUNKS) * CHUNK_TILES, z: sz + Math.floor(i / STRETCH_CHUNKS) * CHUNK_TILES, w: CHUNK_TILES, h: CHUNK_TILES,
        },
        land: null, known: false, whole: false,
      }));
      stretches.push({ cells, mesh: null, trees: null, stale: "built" });
    }
  }
  const range = rangeMesh(scene), rangeLook = range.material as StandardMaterial;

  /** Its scenery looks at the tiles round it, so its neighbours have to be here too, as a whole chunk's do. */
  const knows = ({ x, z }: Rect) => [-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => {
    const nx = x + dx * CHUNK_TILES, nz = z + dz * CHUNK_TILES;
    return !inWorld(map, { x: nx, z: nz, w: 1, h: 1 }) || state.held.keys.has(chunkKey(nx, nz));
  }));
  const build = (untilMs: number) => {
    for (const s of stretches) {
      for (const c of s.cells) {
        const known = c.known || (inWorld(map, c.rect) && knows(c.rect));
        if (c.land && known === c.known) continue;
        if (performance.now() >= untilMs) return;
        c.land = farCell(map, c.rect, known, quality.pick(WILD_SHARE));
        c.known = known;
        s.stale = "built";
      }
    }
  };
  const join = (s: Stretch) => {
    if (s.stale === "built" && s.cells.every((c) => c.land)) {
      const at = `${s.cells[0]!.rect.x},${s.cells[0]!.rect.z}`;
      s.mesh ??= stretchMesh(scene, material, `far-${at}`);
      fill(s.mesh, s.cells);
      s.trees?.dispose();
      s.trees = farTreesMesh(scene, `far-trees-${at}`, treeMaterial, s.cells.flatMap((c) => [...c.land!.own, ...c.land!.wild]));
    } else if (s.stale !== "shown" || !s.mesh) return;
    s.stale = "no";
    s.mesh!.updateIndices(shownIndices(s.cells));
    s.mesh!.setEnabled(s.cells.some((c) => !c.whole));
  };
  return {
    frame(eye, whole, budgetMs) {
      build(performance.now() + budgetMs);
      let filled = false;
      for (const s of stretches) {
        for (const c of s.cells) {
          const now = whole(chunkKey(c.rect.x, c.rect.z));
          if (now === c.whole) continue;
          c.whole = now;
          if (s.stale === "no") s.stale = "shown";
        }
        // One a frame: filling a stretch takes a millisecond or two.
        if (s.stale === "no" || (s.stale === "built" && filled)) continue;
        filled ||= s.stale === "built";
        join(s);
      }
      range.position.set(eye.x, 0, eye.z);
      const { r, g, b: blue } = scene.fogColor;
      rangeLook.emissiveColor.set(...rangeColor([r, g, blue]));
    },
    wildNear(eye, tiles) {
      const near = new Map<string, readonly PlacedTree[]>();
      for (const { cells } of stretches) {
        for (const { rect, land } of cells) {
          if (land?.wild.length && distToRect(rect, eye.x, eye.z) < tiles) near.set(`wild-${rect.x},${rect.z}`, land.wild);
        }
      }
      return near;
    },
    trees: () => stretches.flatMap((s) => s.trees ?? []),
    dispose() {
      for (const s of stretches) { s.mesh?.dispose(); s.trees?.dispose(); }
      material.dispose();
      range.dispose(false, true);
    },
  };
}

function stretchMesh(scene: Scene, material: StandardMaterial, name: string): Mesh {
  const mesh = new Mesh(name, scene);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}

function fill(mesh: Mesh, cells: readonly Cell[]): void {
  const data = new VertexData(), shapes = cells.map((c) => c.land!.shape);
  data.positions = shapes.flatMap((s) => s.positions);
  data.normals = shapes.flatMap((s) => s.normals);
  data.colors = shapes.flatMap((s) => s.colors);
  data.indices = shapes.flatMap((s) => s.indices);
  data.applyToMesh(mesh, true);
  mesh.refreshBoundingInfo();
}

/** The triangles of the squares not drawn whole; one empty triangle if they all are. */
function shownIndices(cells: readonly Cell[]): Uint32Array {
  const shown: number[] = [];
  let from = 0;
  for (const { land, whole } of cells) {
    const { shape } = land!;
    if (!whole) for (const i of shape.indices) shown.push(i + from);
    from += shape.positions.length / 3;
  }
  return new Uint32Array(shown.length ? shown : [0, 0, 0]);
}

/**
 * Hills on the horizon, moving with the camera as the sky does: a thin shade over the sky itself, so whatever haze and
 * sun glow the sky has there lies on them too.
 */
function rangeMesh(scene: Scene): Mesh {
  const mesh = new Mesh("far-range", scene), data = new VertexData(), { radiusM, heightM, baseY, parts } = RANGE;
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  for (let i = 0; i <= parts; i++) {
    const a = ((i % parts) / parts) * Math.PI * 2, x = Math.cos(a) * radiusM, z = Math.sin(a) * radiusM;
    positions.push(x, baseY, z, x, heightM * rangeAt(a), z);
    colors.push(1, 1, 1, RANGE_ALPHA.foot, 1, 1, 1, RANGE_ALPHA.top);
    if (i < parts) indices.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  Object.assign(data, { positions, indices, colors, normals: positions.map((_, k) => (k % 3 === 1 ? 1 : 0)) });
  data.applyToMesh(mesh);
  mesh.hasVertexAlpha = true;
  // Before anything else see-through, all of it nearer.
  mesh.alphaIndex = -1;
  const m = new StandardMaterial("far-range", scene);
  m.disableLighting = true;
  m.fogEnabled = false;
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  mesh.material = m;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
}
