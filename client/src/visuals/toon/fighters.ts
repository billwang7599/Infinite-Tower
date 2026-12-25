import type { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Geometry } from "@babylonjs/core/Meshes/geometry.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Entity } from "@infinite-tower/shared";
import { bendHull } from "../battle/person/skin.js";
import { ownOutline } from "../battle/pixel.js";
import { ditherFades, ditherPlain } from "./ditherPass.js";
import { isPerson } from "../battle/person/skeleton.js";
import { HULL_SUFFIX, hullNormals } from "./hull.js";
import { toonMarkOf } from "./marks.js";
import { OutlinePlugin, ToonPlugin, type OutlineWidth } from "./plugin.js";
import {
  METALS, metalSpecular, outlineLeastPx, outlineTone, outlineWidthPx, shadeTint, type Rgb,
} from "./tone.js";

const ON_TOP_GROUP = 2;

/** Cel shades a mesh and outlines it; returns its outline hull (a child of the mesh), or null when it takes none. */
export type ToonMesh = (mesh: AbstractMesh) => Mesh | null;

/**
 * Every fighter is cel shaded and outlined: each mesh that turns up under a fighter's node (a body, its gear, your own
 * arms and blade) gets the toon light on its material and an inverted hull in its material's darkest tone, as it's
 * first drawn.
 */
export function toonFighters(scene: Scene, nodes: ReadonlyMap<Entity, TransformNode>, toon: ToonMesh): void {
  const pending: AbstractMesh[] = [];
  scene.onNewMeshAddedObservable.add((mesh) => { pending.push(mesh); });
  scene.onBeforeRenderObservable.add(() => {
    if (pending.length === 0) return;
    const roots = [...nodes.values()];
    for (const mesh of pending.splice(0)) {
      if (mesh.isDisposed() || hulls.has(mesh) || !roots.some((root) => mesh.isDescendantOf(root))) continue;
      toonFighter(mesh, toon);
    }
  });
}

/** One part of a fighter; what hangs under a person's skeleton is that person's, their blade and gear too. */
export function toonFighter(mesh: AbstractMesh, toon: ToonMesh): void {
  toon(mesh);
  const plugin = mesh.material?.pluginManager?.getPlugin<ToonPlugin>(ToonPlugin.NAME);
  if (!plugin) return;
  plugin.fighter = true;
  for (let n = mesh.parent; n; n = n.parent) if (isPerson(n)) plugin.person = true;
}

/** Outline hulls, so a hull being made isn't taken for a new part to shade. */
const hulls = new WeakSet<AbstractMesh>();

/** Each geometry's hull normals, found once however many meshes share it (every person's body). */
const hullOf = new WeakMap<Geometry, Float32Array>();
function hullNormalsOf(mesh: Mesh, positions: ArrayLike<number>, normals: ArrayLike<number>): Float32Array {
  const { geometry } = mesh;
  const kept = geometry && hullOf.get(geometry), found = kept ?? hullNormals(positions, normals);
  if (geometry && !kept) hullOf.set(geometry, found);
  return found;
}

/**
 * The cel look for one scene, for fighters and loaded models alike. `blockPx`: the arena's pixel block (1 when it
 * isn't pixelated), the outline's least width.
 */
export function makeToon(scene: Scene, blockPx: () => number): ToonMesh {
  const outlines = new WeakMap<Material, StandardMaterial>();
  const width: OutlineWidth = (engine) =>
    ({ widthPx: outlineWidthPx(engine.getRenderHeight()), leastPx: outlineLeastPx(blockPx()) });

  const outlineOf = (material: StandardMaterial, base: Rgb): StandardMaterial => {
    let outline = outlines.get(material);
    if (outline) return outline;
    outline = new StandardMaterial(`${material.name}-outline`, scene);
    outline.disableLighting = true;
    outline.diffuseColor = Color3.Black();
    outline.specularColor = Color3.Black();
    const tone = outlineTone(base);
    outline.emissiveColor = new Color3(tone.r, tone.g, tone.b);
    // The hull's inside shows: its front faces are culled.
    outline.backFaceCulling = true;
    outline.cullBackFaces = false;
    new OutlinePlugin(outline, width);
    ditherFades(outline);
    ownOutline(outline);
    outlines.set(material, outline);
    material.onDisposeObservable.addOnce(() => outline!.dispose());
    return outline;
  };

  return (mesh) => {
    const material = mesh.material;
    if (!(mesh instanceof Mesh) || !(material instanceof StandardMaterial)) return null;
    const mark = toonMarkOf(material);
    if (!toonable(mesh, material) || mark.shade === false) {
      // Not cel shaded (an unlit eye), it still fades screen-door with its body.
      if (ditherable(mesh, material) && !material.pluginManager?.getPlugin(ToonPlugin.NAME)) ditherPlain(material);
      return null;
    }
    if (!material.pluginManager?.getPlugin(ToonPlugin.NAME)) {
      ditherFades(material);
      const toon = new ToonPlugin(material), base = mark.base ?? material.diffuseColor;
      const shade = shadeTint(base, mark.shadow);
      toon.shade.set(shade.r, shade.g, shade.b);
      toon.mirror = mark.metal ? METALS[mark.metal].mirror : 0;
      ownOutline(material);
      if (mark.metal) {
        const spec = metalSpecular(mark.base ?? material.diffuseColor, mark.metal);
        material.specularColor = new Color3(spec.r, spec.g, spec.b);
        material.specularPower = METALS[mark.metal].glossiness;
      }
    }
    const positions = mesh.getVerticesData("position"), normals = mesh.getVerticesData("normal");
    const indices = mesh.getIndices();
    if (mark.outline === false || !positions || !normals || !indices) return null;
    const hull = new Mesh(`${mesh.name}${HULL_SUFFIX}`, scene, mesh);
    hulls.add(hull);
    // One that changes shape keeps its own copy: refitHull brings it along.
    const bends = mesh.getVertexBuffer("position")?.isUpdatable() ?? false;
    Object.assign(new VertexData(), {
      positions: bends ? positions.slice() : positions, indices, normals: hullNormalsOf(mesh, positions, normals),
    }).applyToMesh(hull, bends);
    bendHull(hull, mesh);
    hull.material = outlineOf(material, mark.base ?? material.diffuseColor);
    hull.isPickable = false;
    hull.receiveShadows = false;
    hull.renderingGroupId = mesh.renderingGroupId;
    return hull;
  };
}

function toonable(mesh: Mesh, material: StandardMaterial): boolean {
  return !material.disableLighting && ditherable(mesh, material);
}

/** Opaque and drawn in the scene (not on top, not a billboard, no cut-out picture): it can fade screen-door. */
function ditherable(mesh: Mesh, material: StandardMaterial): boolean {
  return material.alpha >= 1 && mesh.renderingGroupId < ON_TOP_GROUP
    && mesh.billboardMode === Mesh.BILLBOARDMODE_NONE
    && !(material.diffuseTexture?.hasAlpha && material.useAlphaFromDiffuseTexture);
}
