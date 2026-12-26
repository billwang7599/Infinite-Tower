import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Light } from "@babylonjs/core/Lights/light.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { seededRandom, type WorldMap } from "@infinite-tower/shared";
import { pixelCanvas } from "../../sprites.js";
import { statueBlock, type Ledge, type Prop } from "../scenery.js";
import { paintSolidAtlas, SOLID_ATLAS_PX } from "./atlas.js";
import { dummyShape } from "./dummy.js";
import { bake, Geo } from "./geo.js";
import { holeIn } from "../holePlugin.js";
import { smoothAtlas } from "../paint/atlas.js";
import { solidCells } from "../paint/solidCells.js";
import { SMOOTH_ON } from "../smooth.js";
import { townNightIn } from "../townNightPlugin.js";
import type { PlacedLandmark } from "./landmarks.js";
import { solidSpots, type SolidSpot } from "./place.js";
import {
  cartShape, craneShape, fenceShape, rubbleShape, ruinShape, shackShape,
} from "./shapes.js";
import { STATUE, statueShape } from "./statue.js";

/** × the sky's ambient, as the town's: faces in shade keep their own colour. */
const SHADE_FILL = 1.2;

export interface SolidArt {
  material: StandardMaterial;
  statue: Geo;
}

export function solidArt(scene: Scene): SolidArt {
  const material = new StandardMaterial("solid-props", scene);
  material.diffuseTexture = SMOOTH_ON
    ? smoothAtlas(scene, "solid-atlas", solidCells())
    : pixelCanvas(scene, "solid-atlas", SOLID_ATLAS_PX, SOLID_ATLAS_PX, paintSolidAtlas, false);
  material.specularColor = Color3.Black();
  material.ambientColor = new Color3(SHADE_FILL, SHADE_FILL, SHADE_FILL);
  // Their faces are wound either way (as the town's), so both sides draw.
  material.backFaceCulling = false;
  let body: Light | null = null;
  townNightIn(material, () => body ??= scene.getLightByName("sky-body"));
  holeIn(material);
  return { material, statue: statueShape() };
}

export interface ChunkSolids {
  /** Every solid prop in the chunk but its statues, as one mesh (null with none). */
  mesh: Mesh | null;
  /** Each statue's figure on its own, so it fades with its plinth; `block` is the box its figure fills. */
  statues: { prop: Prop; mesh: Mesh; block: Ledge }[];
  /** Each landmark on its own too: tall, so it opens round whoever is behind it. */
  landmarks: { mesh: Mesh; block: Ledge }[];
  /** The props still drawn as sprites. */
  rest: Prop[];
}

function shapeOf(spot: SolidSpot): Geo {
  const rand = seededRandom(spot.seed);
  switch (spot.kind) {
    case "fence": return fenceShape(spot.ways);
    case "shack": return shackShape(spot.ways, rand);
    case "ruin": return ruinShape(spot.ways, rand);
    case "cart": return cartShape(rand);
    case "crane": return craneShape();
    case "dummy": return dummyShape();
    default: return rubbleShape(rand);
  }
}

export function chunkSolids(
  scene: Scene, art: SolidArt, map: WorldMap, props: readonly Prop[], name: string, placed: readonly PlacedLandmark[] = [],
): ChunkSolids {
  const { solids, rest } = solidSpots(map, props);
  const merged = new Geo(), statues: ChunkSolids["statues"] = [];
  for (const spot of solids) {
    if (spot.kind === "statue") {
      const g = new Geo();
      bake(g, art.statue, spot.at);
      const mesh = g.mesh(`statue-${name}-${statues.length}`, scene, art.material);
      statues.push({ prop: spot.prop, mesh, block: statueBlock(spot.prop, STATUE.widthTiles, STATUE.heightTiles) });
    } else bake(merged, shapeOf(spot), spot.at);
  }
  const mesh = merged.idx.length > 0 ? merged.mesh(`solids-${name}`, scene, art.material) : null;
  const landmarks = placed.map(({ landmark, block, rand }, i) => {
    const g = new Geo(), { x, z, w, h } = block.rect;
    bake(g, landmark.shape(rand), { x: x + w / 2, y: 0, z: z + h / 2, yaw: 0, scale: 1 });
    return { mesh: g.mesh(`landmark-${name}-${i}`, scene, art.material), block };
  });
  return { mesh, statues, landmarks, rest };
}
