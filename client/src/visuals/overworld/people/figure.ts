/** One person on the overworld in the new style: their quad, turned to the right drawing of their sheet each frame. */
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { turnToward, wrapAngle, type Entity, type Heading, type Vec2, type WornGear } from "@infinite-tower/shared";
import { CAST, type CastId } from "../../../gfx/people/cast.js";
import type { Gait } from "../../../gfx/people/pose.js";
import { cellOf, type SheetPlan } from "../../../gfx/people/sheet.js";
import type { OverworldScene } from "../scene.js";
import { lightPerson } from "./material.js";
import { peopleSheets, PLAIN_PLAYER, type Drawn, type PeopleSheets } from "./sheets.js";
import { frameAt, gaitFor, PX_PER_TILE, seenFrom, standFrame, stepShare, TURN_RATE, viewFor } from "./stepping.js";

const WAY: Readonly<Record<Heading, number>> = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 };
/** Someone standing keeps the exact way they last walked, unless what they face (a quarter turn's worth) has changed. */
const SAME_WAY_RAD = Math.PI / 4 + 0.05;
/** Moved further than this in a frame, they were set down there, not walked. */
const SET_DOWN_TILES = 1;
/** Someone whose drawing is this long in coming is shown the old way until it's there. */
const LATE_TIME = 6;
/** The drawn soles lie this much under the point the feet stand on; lifted, the ground doesn't cut them. */
const LIFT_PX = 2;

export interface Figure {
  id: CastId;
  sheets: PeopleSheets;
  key: string;
  shown: Drawn | null;
  cell: number;
  gait: Gait;
  phase: number;
  view: number | null;
  wayRad: number | null;
  last: Vec2 | null;
  light: Vector3;
  /** How long there's been no drawing of them to show. */
  unseenTime: number;
}

export function newFigure(view: OverworldScene, id: CastId, gear: WornGear): Figure {
  const sheets = peopleSheets(view.scene);
  return {
    id, sheets, key: sheets.take(id, gear), shown: null, cell: -1, gait: "stand", phase: 0, view: null, wayRad: null, last: null, light: new Vector3(), unseenTime: 0,
  };
}

export function dressFigure(f: Figure, gear: WornGear): void {
  const was = f.key;
  f.key = f.sheets.take(f.id, gear);
  f.sheets.let(was);
}

export const dropFigure = (f: Figure): void => f.sheets.let(f.key);

export interface Going { at: Vec2; vx: number; vz: number; heading: Heading }

/** Whether they need the old sprite in their place: their drawing couldn't be painted, or is long in coming. */
export const needsStandIn = (f: Figure): boolean => !f.shown && (f.unseenTime > LATE_TIME || f.sheets.failed(f.key));

/** Steps, turns and shows the figure for this frame. Hidden until there's a drawing of it. */
export function drawFigure(f: Figure, mesh: Mesh, view: OverworldScene, going: Going, e: Entity, time: number, dt: number): void {
  wear(f, mesh);
  mesh.setEnabled(f.shown !== null);
  const { at, vx, vz, heading } = going, moved = f.last ? Math.hypot(at.x - f.last.x, at.z - f.last.z) : 0;
  f.last = { x: at.x, z: at.z };
  if (!f.shown) return void (f.unseenTime += dt);
  const { plan } = f.shown, gait = gaitFor(Math.hypot(vx, vz), f.gait, plan.gaits);
  f.gait = gait;
  if (moved < SET_DOWN_TILES) f.phase = (f.phase + stepShare(moved, gait, CAST[f.id].person.build)) % 1;
  turn(f, gait, going, heading, dt);
  f.view = viewFor(seenFrom(f.wayRad!, view.yawRad), f.view);
  const frame = gait === "stand" ? standFrame(time, e) : frameAt(gait, f.phase), cell = cellOf(plan, gait, frame, f.view);
  if (cell !== f.cell) showCell(mesh, plan, f.cell = cell);
  light(f, mesh, view, at);
}

function turn(f: Figure, gait: Gait, { vx, vz }: Going, heading: Heading, dt: number): void {
  const faced = WAY[heading];
  if (f.wayRad === null) f.wayRad = faced;
  const wanted = gait !== "stand" ? Math.atan2(vx, vz) : Math.abs(wrapAngle(f.wayRad - faced)) <= SAME_WAY_RAD ? f.wayRad : faced;
  f.wayRad = turnToward(f.wayRad, wanted, TURN_RATE * dt);
}

/** The sheet they wear once it's painted; before that the one they had, or the plain player's for another player. */
function wear(f: Figure, mesh: Mesh): void {
  const drawn = f.sheets.get(f.key) ?? f.shown ?? (f.id === "player" ? f.sheets.get(PLAIN_PLAYER) : null);
  if (drawn === f.shown || !drawn) return;
  f.shown = drawn;
  f.cell = -1;
  mesh.material = drawn.material;
  const { cellWidth: w, cellHeight: h, originX, originY } = drawn.plan, k = 1 / PX_PER_TILE;
  const left = -originX * k, right = (w - originX) * k, foot = (originY - h + LIFT_PX) * k, top = (originY + LIFT_PX) * k;
  mesh.setVerticesData(VertexBuffer.PositionKind, [left, foot, 0, right, foot, 0, right, top, 0, left, top, 0], true);
  mesh.refreshBoundingInfo();
}

function showCell(mesh: Mesh, plan: SheetPlan, cell: number): void {
  const { cellWidth, cellHeight, columns, width, height } = plan;
  const x = (cell % columns) * cellWidth, y = Math.floor(cell / columns) * cellHeight;
  const [l, r, t, b] = [x / width, (x + cellWidth) / width, y / height, (y + cellHeight) / height];
  mesh.setVerticesData(VertexBuffer.UVKind, [l, b, r, b, r, t, l, t], true);
}

const way = new Vector3();

/** The light's way as the picture is turned: along it, up it and out of it toward us. */
function light(f: Figure, mesh: Mesh, view: OverworldScene, at: Vec2): void {
  view.sky.lightWay({ x: at.x, y: 0.8, z: at.z }, way);
  const [c, s] = [Math.cos(view.yawRad), Math.sin(view.yawRad)];
  f.light.set(way.x * c - way.z * s, way.y, -(way.x * s + way.z * c));
  lightPerson(mesh, f.light);
}
