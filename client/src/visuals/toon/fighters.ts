import {
  Color3, Mesh, StandardMaterial, VertexData, type AbstractMesh, type Material, type Scene, type TransformNode,
} from "@babylonjs/core";
import type { Entity } from "@infinite-tower/shared";
import { ownOutline } from "../battle/pixel.js";
import { hullNormals } from "./hull.js";
import { toonMarkOf } from "./marks.js";
import { OutlinePlugin, ToonPlugin, type OutlineWidth } from "./plugin.js";
import {
  METALS, metalSpecular, outlineLeastPx, outlineTone, outlineWidthPx, shadeTint, type Rgb,
} from "./tone.js";

const ON_TOP_GROUP = 2;

/**
 * Every fighter is cel shaded and outlined: each mesh that turns up under a fighter's node (a body, its gear, your own
 * arms and blade) gets the toon light on its material and an inverted hull in its material's darkest tone, as it's
 * first drawn. `blockPx`: the arena's pixel block (1 when it isn't pixelated), the outline's least width.
 */
export function toonFighters(scene: Scene, nodes: ReadonlyMap<Entity, TransformNode>, blockPx: () => number): void {
  const pending: AbstractMesh[] = [];
  let cloning = false;
  const outlines = new WeakMap<Material, StandardMaterial>();
  const width: OutlineWidth = (engine) =>
    ({ widthPx: outlineWidthPx(engine.getRenderHeight()), leastPx: outlineLeastPx(blockPx()) });
  scene.onNewMeshAddedObservable.add((mesh) => {
    if (!cloning) pending.push(mesh);
  });
  scene.onBeforeRenderObservable.add(() => {
    if (pending.length === 0) return;
    const roots = [...nodes.values()];
    for (const mesh of pending.splice(0)) {
      if (!mesh.isDisposed() && roots.some((root) => mesh.isDescendantOf(root))) toonMesh(mesh);
    }
  });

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
    ownOutline(outline);
    outlines.set(material, outline);
    material.onDisposeObservable.addOnce(() => outline!.dispose());
    return outline;
  };

  const toonMesh = (mesh: AbstractMesh) => {
    const material = mesh.material;
    if (!(mesh instanceof Mesh) || !(material instanceof StandardMaterial) || !toonable(mesh, material)) return;
    const mark = toonMarkOf(material);
    if (mark.shade === false) return;
    if (!material.pluginManager?.getPlugin(ToonPlugin.NAME)) {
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
    if (mark.outline === false || !positions || !normals || !indices) return;
    cloning = true;
    const hull = new Mesh(`${mesh.name}-outline`, scene, mesh);
    cloning = false;
    Object.assign(new VertexData(), { positions, indices, normals: hullNormals(positions, normals) }).applyToMesh(hull);
    hull.material = outlineOf(material, mark.base ?? material.diffuseColor);
    hull.isPickable = false;
    hull.receiveShadows = false;
    hull.renderingGroupId = mesh.renderingGroupId;
  };
}

function toonable(mesh: Mesh, material: StandardMaterial): boolean {
  return !material.disableLighting && material.alpha >= 1 && mesh.renderingGroupId < ON_TOP_GROUP
    && mesh.billboardMode === Mesh.BILLBOARDMODE_NONE
    && !(material.diffuseTexture?.hasAlpha && material.useAlphaFromDiffuseTexture);
}
