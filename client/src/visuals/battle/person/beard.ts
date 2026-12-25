import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Beard } from "../../../gfx/look/beard.js";
import { HAIR_STRIPS } from "./hairPicture.js";
import { HEAD, inHead, lockData, sweptData, type Lock } from "./head.js";
import type { Kit } from "./model.js";
import { M_PER_PX } from "./skeleton.js";

/** On the unit head (+z the face, the chin at y -1): down the beard's middle, its half-width and how thick it is. */
interface Ring { y: number; z: number; half: number; thick: number }
interface BeardShape { moustache: readonly Lock[]; chin: readonly Ring[] }

/** Only the beards of NPCs who fight; the rest are drawn on the overworld alone (gfx/look/beard.ts). */
const SHAPES: Partial<Record<Beard, BeardShape>> = {
  /** Narrow, to a point, short enough to hang clear of the chest when the head dips. */
  pointed: {
    moustache: [-1, 1].map((s) => ({
      from: { x: s * 0.03, y: -0.53, z: 0.87 }, to: { x: s * 0.31, y: -0.92, z: 0.6 }, width: 0.22, bow: 0.1,
    })),
    chin: [
      { y: -0.76, z: 0.6, half: 0.23, thick: 0.13 }, { y: -0.94, z: 0.56, half: 0.26, thick: 0.19 },
      { y: -1.14, z: 0.56, half: 0.21, thick: 0.17 }, { y: -1.3, z: 0.6, half: 0.12, thick: 0.1 },
      { y: -1.44, z: 0.65, half: 0, thick: 0 },
    ],
  },
};

const SIDES = 14, WIDTH_M = HEAD.x * M_PER_PX, DEPTH_M = HEAD.z * M_PER_PX;

/** One mesh, in the hair's colours, fixed to the head so it goes wherever the chin does. */
export function buildBeard({ scene, part, mat }: Kit, head: TransformNode, beard: Beard): void {
  const shape = SHAPES[beard];
  if (!shape) return;
  const chin: VertexData = sweptData(shape.chin.map(({ y, z, half, thick }) => ({
    at: inHead({ x: 0, y, z }), r: half * WIDTH_M, flat: half ? (thick * DEPTH_M) / (half * WIDTH_M) : 1,
  })), { smooth: 4, sides: SIDES, domes: [true, false] });
  const mesh = new Mesh("person-beard", scene);
  chin.merge(shape.moustache.map((l) => lockData(l, (at) => at)), true).applyToMesh(mesh);
  // The hair picture is strips side by side: a beard's locks all wear the first, the plain one.
  const uv = mesh.getVerticesData("uv")!;
  mesh.setVerticesData("uv", uv.map((v, i) => (i % 2 ? v : (0.05 + 0.9 * v) / HAIR_STRIPS)));
  part(mesh, head, mat("hair"));
}
