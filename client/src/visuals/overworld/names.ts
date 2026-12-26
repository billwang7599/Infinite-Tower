/** The name over a player's or an NPC's head, and the crossed swords over one in a fight. */
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { standingQuad } from "./cards.js";
import type { OverworldScene } from "./scene.js";

export const NAME_HEIGHT_TILES = 0.4;
export const MARKER_TILES = 0.8;
const NAME_WIDTH_TILES = 2.4;
const NAME_TEXTURE_PX = { width: 384, height: 64 };

export interface Named {
  name: Mesh;
  fighting: Mesh;
}

export function namedExtras(view: OverworldScene, name: string): Named {
  const { scene, materials } = view;
  let material = materials.names.get(name);
  if (!material) materials.names.set(name, material = nameMaterial(scene, name));
  const nameMesh = standingQuad(scene, "overworld-name", NAME_WIDTH_TILES, NAME_HEIGHT_TILES);
  nameMesh.material = material;
  const fighting = standingQuad(scene, "overworld-fighting", MARKER_TILES, MARKER_TILES);
  fighting.material = view.materials.fighting;
  fighting.setEnabled(false);
  return { name: nameMesh, fighting };
}

function nameMaterial(scene: Scene, name: string): StandardMaterial {
  const texture = new DynamicTexture("overworld-name", NAME_TEXTURE_PX, scene, true);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  ctx.font = `600 40px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(10, 8, 14, 0.85)";
  ctx.fillStyle = "#f2ead8";
  const { width, height } = NAME_TEXTURE_PX;
  ctx.strokeText(name, width / 2, height / 2, width - 16);
  ctx.fillText(name, width / 2, height / 2, width - 16);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial("overworld-name", scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.disableLighting = true;
  material.emissiveColor = Color3.White();
  material.backFaceCulling = false;
  return material;
}
