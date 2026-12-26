import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { tone } from "../ramps.js";

/**
 * A small glowing bog mushroom: a pale stem and a domed cap, dark on top and glowing at its rim and gills.
 * Unlit, and kept under 1 so the bloom only just catches the gills: it never outshines a fighter or the aim ring.
 */
const SHAPE = { capDiameter: 0.32, capHeight: 0.13, stemHeight: 0.13, stemDiameter: 0.055 };
const TOP = tone("bogGlow", 2).scale(0.55);
const RIM = tone("bogGlow", 1.1);
const GILLS = tone("bogGlow", 0.2);
const STEM = tone("moss", 1.8);

function paint(mesh: Mesh, color: (y: number) => Color3): void {
  const at = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const colors = new Float32Array((at.length / 3) * 4);
  for (let i = 0; i < at.length / 3; i++) {
    const c = color(at[i * 3 + 1]!);
    colors.set([c.r, c.g, c.b, 1], i * 4);
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
}

export function bogMushroom(scene: Scene, own: <M extends Material>(m: M) => M): Mesh {
  const { capDiameter, capHeight, stemHeight, stemDiameter } = SHAPE;
  const stem = MeshBuilder.CreateCylinder("mire-cap-stem",
    { height: stemHeight, diameterTop: stemDiameter * 0.8, diameterBottom: stemDiameter, tessellation: 5 }, scene);
  stem.position.y = stemHeight / 2;
  stem.bakeCurrentTransformIntoVertices();
  paint(stem, () => STEM);
  const dome = MeshBuilder.CreateSphere("mire-cap-dome", { diameter: capDiameter, segments: 6, slice: 0.5 }, scene);
  dome.scaling.y = (capHeight * 2) / capDiameter;
  dome.position.y = stemHeight;
  dome.bakeCurrentTransformIntoVertices();
  paint(dome, (y) => Color3.Lerp(RIM, TOP, Math.min(1, Math.max(0, (y - stemHeight) / capHeight)) ** 0.6));
  const gills = MeshBuilder.CreateDisc("mire-cap-gills", { radius: capDiameter / 2, tessellation: 12 }, scene);
  gills.rotation.x = -Math.PI / 2;
  gills.position.y = stemHeight - 0.005;
  gills.bakeCurrentTransformIntoVertices();
  paint(gills, () => GILLS);
  const mushroom = Mesh.MergeMeshes([stem, dome, gills], true)!;
  mushroom.name = "mire-cap";
  const glow = own(new StandardMaterial("mire-glow", scene));
  glow.disableLighting = true;
  // Unlit, the colour is the emissive times the vertex colours: white emissive shows the painted shading as it is.
  glow.diffuseColor = Color3.Black();
  glow.emissiveColor = Color3.White();
  glow.specularColor = Color3.Black();
  glow.backFaceCulling = false;
  mushroom.material = glow;
  return mushroom;
}
