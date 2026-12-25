/**
 * The quad a person's picture is on. Their soles stand on the ground and never leave it: when they rise a pixel (a
 * breath, or a step passing) the row of trousers under the tunic is drawn two high, and what's above it goes up.
 */
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { VIEWS } from "../../gfx/look/art.js";

const ROWS = VIEWS.chibi.height;
/** The empty rows under a person's soles. */
const UNDER_SOLES_PX = 1;
/** The row of a person's picture that stretches. */
export const STRETCHED_ROW = 26;
/** Their feet are this share of the picture's height above its bottom edge. */
export const PERSON_FOOT_SHARE = UNDER_SOLES_PX / ROWS;

/** Where the quad is cut across, in rows from the picture's top. */
const CUTS = [0, STRETCHED_ROW, STRETCHED_ROW + 1, ROWS];
export const FIGURE_VERTICES = CUTS.length * 2;

/** The corners, left and right at each cut, with what's over the stretched row `riseTiles` up. */
export const figurePositions = (sizeTiles: number, riseTiles: number): number[] => CUTS.flatMap((row) => {
  const y = sizeTiles * (1 - PERSON_FOOT_SHARE - row / ROWS) + (row <= STRETCHED_ROW ? riseTiles : 0);
  return [-sizeTiles / 2, y, 0, sizeTiles / 2, y, 0];
});

export function figureQuad(scene: Scene, name: string, sizeTiles: number): Mesh {
  const mesh = new Mesh(name, scene), data = new VertexData();
  data.positions = figurePositions(sizeTiles, 0);
  data.normals = CUTS.flatMap(() => [0, 0, -1, 0, 0, -1]);
  data.uvs = CUTS.flatMap((row) => [0, 1 - row / ROWS, 1, 1 - row / ROWS]);
  data.indices = CUTS.slice(1).flatMap((_, i) => [2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i]);
  data.applyToMesh(mesh, true);
  return mesh;
}

export const raiseFigure = (mesh: Mesh, sizeTiles: number, riseTiles: number): void => {
  mesh.updateVerticesData(VertexBuffer.PositionKind, figurePositions(sizeTiles, riseTiles));
};
