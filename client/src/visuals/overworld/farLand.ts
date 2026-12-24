/**
 * The land past what's drawn whole (chunks.ts), out to the horizon: only its shape and colours. Where the world is
 * known it's the world itself, tile by tile: its ground, trees, walls and roofs, a few triangles each. Round it, where
 * there is no world, meadows and woods roll up into low hills, so no edge ever shows. Nobody can walk there: it is
 * scenery, like the sky.
 */
import {
  distToRect, inRect, regionAt, seededRandom, tileAt, type Rect, type Theme, type TileKind, type WorldMap,
} from "@infinite-tower/shared";
import { RAMPS, rgbOf, scaleRgb, tone, type Ramp, type Rgb } from "../regions/palette.js";
import { tileLooksOf } from "../regions/index.js";
import { tileProps } from "../regions/tiles.js";
import { archUnderY } from "./cameraSolids.js";
import { addBox, addDeadTree, addPine, addRoof, addRoundTree, emptyShape, vertex, type FarTree, type Shape } from "./farShape.js";
import { landNoise } from "./landNoise.js";
import { chunkScenery, type Ledge, type PropKind } from "./scenery.js";
import type { RoofKind, WallKind } from "./town.js";

export const FAR = {
  /** How far the made-up land goes past the world's own edge. */
  outTiles: 160,
  /** Just under the real ground, so the two never fight where they meet. */
  groundY: -0.04,
  /** Hills start this far from the nearest region, are whole this much further, and rise this high at most. */
  hillsFromTiles: 26,
  hillsOverTiles: 130,
  hillTiles: 15,
  /** Ground squares a side: fine where the world is, coarse past it. */
  worldStep: 2,
  outStep: 4,
} as const;

/** How far (x, z) is from the nearest place there is. */
const awayFrom = (map: Pick<WorldMap, "regions">, x: number, z: number): number =>
  Math.min(...map.regions.map((r) => distToRect(r.area, x, z)));

export function hillY(map: Pick<WorldMap, "regions">, x: number, z: number): number {
  const t = Math.min(1, Math.max(0, (awayFrom(map, x, z) - FAR.hillsFromTiles) / FAR.hillsOverTiles));
  if (t === 0) return FAR.groundY;
  const roll = 0.65 * landNoise(x * 0.018 + 31, z * 0.018 + 7) + 0.35 * landNoise(x * 0.05, z * 0.05);
  return FAR.groundY + t * t * (3 - 2 * t) * FAR.hillTiles * (0.25 + 0.75 * roll);
}

interface Ground { ramp: Ramp; tone: number }
const of = (ramp: Ramp, at = 0): Ground => ({ ramp, tone: at });
const TURF: Record<Theme, Ground> = {
  "grass-field": of(RAMPS.grass, -0.45), kingdom: of(RAMPS.grass, -0.45), mistwood: of(RAMPS.pine, -0.6), quarry: of(RAMPS.earth, -0.2),
};
const LAID: Partial<Record<TileKind, Ground>> = {
  path: of(RAMPS.earth, -0.3), bridge: of(RAMPS.wood), ruinFloor: of(RAMPS.wildStone), pad: of(RAMPS.wildStone), marble: of(RAMPS.paleStone),
  carpet: of(RAMPS.clothRed), cobbles: of(RAMPS.castleStone, -0.3), paving: of(RAMPS.paleStone, -0.5), water: of(RAMPS.water),
  ruinWall: of(RAMPS.wildStone), castleWall: of(RAMPS.castleWall), house: of(RAMPS.paleStone, -0.5), cutStone: of(RAMPS.wildStone),
  cart: of(RAMPS.earth), crane: of(RAMPS.earth), fountain: of(RAMPS.water), statue: of(RAMPS.paleStone, -0.5), lamp: of(RAMPS.paleStone, -0.5),
};

export function groundColor(map: WorldMap, x: number, z: number): Rgb {
  const kind = tileAt(map, x, z), theme = kind || awayFrom(map, x, z) < 8 ? regionAt(map, x, z).theme : "grass-field";
  // Past the world a quarry's or a town's ground gives way to turf.
  const { ramp, tone: at } = (kind && LAID[kind]) || TURF[kind ? theme : theme === "mistwood" ? theme : "grass-field"];
  return tone(ramp, at + 0.35 * (landNoise(x * 0.085, z * 0.085) - 0.5));
}

const BARK = rgbOf(RAMPS.wood.shade);
/** As drawn close by: the models' paint takes this much of the light (smooth.ts SMOOTH_MODEL_TONE), the walls their own. */
const LEAF = 0.8;
const ROOFS: Record<RoofKind, Rgb> = {
  red: rgbOf("#86402f"), slate: rgbOf("#4f5866"), brown: rgbOf("#6a5038"), green: rgbOf("#4f7d6a"),
};
const WALLS: Record<WallKind, Rgb> = {
  timber: rgbOf(RAMPS.plaster.mid), stone: rgbOf(RAMPS.castleStone.mid), ochre: rgbOf(RAMPS.plaster.shade), brick: rgbOf(RAMPS.brick.mid),
};
const STONE = { side: rgbOf(RAMPS.castleWall.mid), top: rgbOf(RAMPS.castleWall.light) };
const CUT = { side: rgbOf(RAMPS.wildStone.mid), top: rgbOf(RAMPS.wildStone.light) };

type TreeKind = "tree" | "pine" | "deadTree";
const TREES: ReadonlySet<PropKind> = new Set<TreeKind>(["tree", "pine", "deadTree"]);
/** Tiles at a prop's scale of 1, near enough the models' (sceneryModels.ts). */
const TREE_SIZE: Record<TreeKind, { halfWidth: number; height: number }> = {
  tree: { halfWidth: 1.55, height: 3.9 }, pine: { halfWidth: 1.05, height: 4.4 }, deadTree: { halfWidth: 1, height: 3.2 },
};

function addTree(s: Shape, kind: TreeKind, x: number, y: number, z: number, scale: number, rand: () => number): void {
  const size = TREE_SIZE[kind], t: FarTree = { x, y, z, halfWidth: size.halfWidth * scale, height: size.height * scale, turn: rand() * 6.28 };
  const shade = rand() * 0.5 - 0.35;
  if (kind === "pine") addPine(s, t, scaleRgb(tone(RAMPS.pine, shade), LEAF), BARK);
  else if (kind === "deadTree") addDeadTree(s, t, rgbOf(RAMPS.wood.mid));
  else addRoundTree(s, t, scaleRgb(tone(rand() < 0.125 ? RAMPS.autumn : RAMPS.leaves, shade), LEAF), BARK);
}

function addLedge(s: Shape, l: Ledge): void {
  if (l.look === "castle" || l.look === "column") addBox(s, l.rect, 0, l.topY + 0.4, STONE.side, STONE.top);
  else if (l.look === "gate") addBox(s, l.rect, archUnderY(l.topY) + 0.6, l.topY + 0.4, STONE.side, STONE.top);
  else if (l.look === "quarry") addBox(s, l.rect, 0, l.topY, CUT.side, CUT.top);
  else if (l.look === "house" && l.house) {
    const { roof, ridge, wallY, walls } = l.house, wall = WALLS[walls];
    addBox(s, l.rect, 0, roof ? wallY : l.topY, wall, wall);
    if (!roof || !ridge) return;
    const eaves = { x: l.rect.x - 0.3, z: l.rect.z - 0.3, w: l.rect.w + 0.6, h: l.rect.h + 0.6 };
    addRoof(s, eaves, ridge, wallY, l.topY, ROOFS[roof], wall);
  }
}

function addGround(s: Shape, map: WorldMap, cell: Rect, step: number): void {
  const n = cell.w / step, first = s.positions.length / 3;
  for (let i = 0; i <= n; i++) {
    for (let k = 0; k <= n; k++) {
      const x = cell.x + i * step, z = cell.z + k * step, y = hillY(map, x, z);
      const ex = hillY(map, x + 2, z) - y, ez = hillY(map, x, z + 2) - y, len = Math.hypot(ex, 2, ez);
      vertex(s, [x, y, z], [-ex / len, 2 / len, -ez / len], groundColor(map, x + 0.01, z + 0.01));
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const a = first + i * (n + 1) + k, b = a + n + 1;
      s.indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
}

/** Woods in some places and open meadow in others, thickest right round the world's edge, as its own forests are. */
function wildTrees(s: Shape, map: WorldMap, cell: Rect, share: number): void {
  const rand = seededRandom(91 + cell.x * 7919 + cell.z * 104729);
  for (let i = 0; i < cell.w * cell.h * 0.09; i++) {
    const x = cell.x + rand() * cell.w, z = cell.z + rand() * cell.h, away = awayFrom(map, x, z), keep = rand();
    const wood = landNoise(x * 0.03 + 5, z * 0.03 + 90), edge = Math.max(0, 1 - away / 40);
    if (away < 1 || keep > share * Math.min(1, edge * 0.9 + Math.max(0, wood - 0.45) * 2.4)) continue;
    const kind = landNoise(x * 0.02 + 60, z * 0.02) > 0.55 ? "pine" : "tree";
    addTree(s, kind, x, hillY(map, x, z) - 0.1, z, 0.6 + rand() * 0.35, rand);
  }
}

/** One cell (a chunk's square) of the far land. `known`: the world's own tiles there have been sent. */
export function farCell(map: WorldMap, cell: Rect, known: boolean, wildShare: number): Shape {
  const s = emptyShape(), any = known && map.regions.some((r) => overlaps(r.area, cell));
  addGround(s, map, cell, any ? FAR.worldStep : FAR.outStep);
  if (any) {
    for (const l of chunkScenery(map, cell).ledges.slice(1)) addLedge(s, l);
    for (const p of tileProps(map, cell, tileLooksOf(map))) {
      if (!TREES.has(p.kind)) continue;
      addTree(s, p.kind as TreeKind, p.x, p.y, p.z, p.scale, seededRandom(5 + Math.floor(p.x) * 7919 + Math.floor(p.z) * 104729));
    }
  }
  wildTrees(s, map, cell, wildShare);
  return s;
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.h && b.z < a.z + a.h;

/** How a distant range of hills stands round the horizon: its height at a turn round, 0 to 1. */
export const rangeAt = (turnRad: number): number => {
  const x = Math.cos(turnRad) * 3.1, z = Math.sin(turnRad) * 3.1;
  return 0.35 + 0.65 * (0.6 * landNoise(x + 9, z + 9) + 0.4 * landNoise(x * 3 + 40, z * 3 + 40));
};

/** The range's colour: the land's blue-green shade, as light as the air. Laid thinly over the sky (RANGE_ALPHA). */
export const rangeColor = (fog: Rgb): Rgb => {
  const light = Math.max(...fog);
  return [light * 0.42, light * 0.56, light * 0.66];
};
/** How much of the sky's own haze it covers, at its foot (in the mist) and its top. */
export const RANGE_ALPHA = { foot: 0.12, top: 0.32 } as const;

export const inWorld = (map: Pick<WorldMap, "bounds">, cell: Rect): boolean => inRect(map.bounds, cell.x + 1, cell.z + 1);
