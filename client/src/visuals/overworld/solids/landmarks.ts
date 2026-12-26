import { inRect, seededRandom, type Rect, type WorldMap } from "@infinite-tower/shared";
import { GRASS_FIELD_LANDMARKS } from "../../regions/grass-field/landmarks.js";
import { FALLOW_ORCHARD_LANDMARKS } from "../../regions/orchard/landmarks.js";
import { LONG_MERE_LANDMARKS } from "../../regions/mere/landmarks.js";
import { LOOMSEND_LANDMARKS } from "../../regions/loomsend/landmarks.js";
import { MISTWOOD_LANDMARKS } from "../../regions/mistwood/landmarks.js";
import { CAIRN_MOOR_LANDMARKS } from "../../regions/moor/landmarks.js";
import type { Ledge, Prop } from "../scenery.js";
import { middleIn } from "../town.js";
import type { Geo } from "./geo.js";

/** A built thing only one place has. */
export interface Landmark {
  /** The solid tiles it stands on, in its region's own tiles; whatever they'd grow or carry gives way to it. */
  rect: Rect;
  heightTiles: number;
  /** Drawn round (0, 0, 0), the middle of its rect at the ground: +x east, +z north. `SOLID_CELL` names its pictures. */
  shape: (rand: () => number) => Geo;
  /** Tall enough to know the place by: a fight shows it from further off than the land round it is whole. */
  far?: true;
}

/** By region id. */
export const LANDMARKS: Readonly<Record<string, readonly Landmark[]>> = {
  "grass-field": GRASS_FIELD_LANDMARKS,
  "fallow-orchard": FALLOW_ORCHARD_LANDMARKS,
  "long-mere": LONG_MERE_LANDMARKS,
  "cairn-moor": CAIRN_MOOR_LANDMARKS,
  mistwood: MISTWOOD_LANDMARKS,
  loomsend: LOOMSEND_LANDMARKS,
};

export interface PlacedLandmark { landmark: Landmark; block: Ledge; rand: () => number }

export const landmarksIn = (map: Pick<WorldMap, "regions">): PlacedLandmark[] =>
  map.regions.flatMap(({ id, area }) => (LANDMARKS[id] ?? []).map((landmark) => {
    const { x, z, w, h } = landmark.rect;
    const rect = { x: area.x + area.w / 2 + x, z: area.z + area.h / 2 + z, w, h };
    return { landmark, block: { rect, topY: landmark.heightTiles }, rand: seededRandom(11 + rect.x * 7919 + rect.z * 104729) };
  }));

/** Each landmark is drawn whole, by the chunk its middle is in. */
export const landmarksOf = (map: Pick<WorldMap, "regions">, chunk: Rect): PlacedLandmark[] =>
  landmarksIn(map).filter(({ block }) => middleIn(block.rect, chunk));

/** `props` without what a landmark's own tiles carry: no boulder lands on a boat, no bush on a cart. */
export function clearOfLandmarks<P extends Pick<Prop, "x" | "z">>(map: Pick<WorldMap, "regions">, props: readonly P[]): P[] {
  const taken = landmarksIn(map).map((l) => l.block.rect);
  return props.filter((p) => !taken.some((r) => inRect(r, p.x, p.z)));
}
