/**
 * One person's whole sheet: every way round, every step of every gait, in one picture, with a second one saying which
 * way each pixel faces (for the light). Every cell is one size, just big enough for the biggest drawing.
 */
import type { WornGear } from "@infinite-tower/shared";
import { CAST, type Cast, type CastId } from "./cast.js";
import { face } from "./face.js";
import { loadOf } from "./gear.js";
import type { Person } from "./people.js";
import { carrying, GAITS, poseOf, skeletonOf, type Gait } from "./pose.js";
import { PEOPLE_RAMPS } from "./ramps.js";
import { render, type Picture } from "./render.js";
import { standingAs } from "./stances.js";

/** Ways round, an eighth of a turn apart: 0 faces us, 2 the screen's right, 4 away, 6 its left. */
export const VIEWS = 8;

/** Room to draw in before a cell is cut to size, and where the feet stand in it. */
const ROOM = { width: 112, height: 104, x: 56, y: 94 };
/** Empty pixels kept round each cell, so smaller copies of the sheet (seen from afar) don't run into each other. */
const GUTTER = 4;

export interface SheetPlan {
  cellWidth: number;
  cellHeight: number;
  /** Where the ground point between the feet is in a cell, from its top left. */
  originX: number;
  originY: number;
  columns: number;
  width: number;
  height: number;
  gaits: readonly Gait[];
}

export interface Sheet {
  plan: SheetPlan;
  /** Colours, four bytes a pixel. */
  rgba: Uint8Array;
  /** The way each pixel faces, right and up, two bytes a pixel, 128 none. */
  facing: Uint8Array;
}

/** Which cell of the sheet holds this drawing. */
export function cellOf(plan: Pick<SheetPlan, "gaits">, gait: Gait, frame: number, view: number): number {
  let first = 0;
  for (const g of plan.gaits) {
    if (g === gait) return (first + frame) * VIEWS + view;
    first += GAITS[g].frames;
  }
  throw new RangeError(`no ${gait} in this sheet`);
}

export function drawPerson(person: Person, gear: WornGear, gait: Gait, frame: number, yawRad: number): Picture {
  const loads = person.loads ?? [loadOf(gear.leftHand), loadOf(gear.rightHand)];
  // What's a person's own to hold is part of how they stand; gear is held its own way.
  const held = carrying(poseOf(gait, frame), loads), own = person.loads ? [null, null] as const : loads;
  const s = skeletonOf(person.build, person.stance && gait === "stand" ? standingAs(held, person.stance, own) : held);
  const view = { width: ROOM.width, height: ROOM.height, origin: [ROOM.x, ROOM.y] as const, yawRad, size: person.build.size };
  const stamps = person.stamps?.(s, view) ?? face(s.head, person.face, s.pose.eyes === "shut", view);
  return render(person.parts(s, gear), view, stamps);
}

const hex = (color: string): number[] => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

export function paintSheet(id: CastId, gear: WornGear = {}): Sheet {
  const { person, gaits }: Cast = CAST[id], pictures: Picture[] = [];
  for (const gait of gaits) for (let frame = 0; frame < GAITS[gait].frames; frame++) for (let v = 0; v < VIEWS; v++) {
    pictures.push(drawPerson(person, gear, gait, frame, (v * 2 * Math.PI) / VIEWS));
  }
  return packed(pictures, gaits, { ...PEOPLE_RAMPS, ...person.colours });
}

function packed(pictures: readonly Picture[], gaits: readonly Gait[], ramps: Readonly<Record<string, readonly string[]>>): Sheet {
  const { width: w, height: h } = ROOM;
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (const { ink } of pictures) for (let i = 0; i < ink.length; i++) {
    if (!ink[i]) continue;
    const x = i % w, y = (i / w) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const cellWidth = x1 - x0 + 1 + GUTTER * 2, cellHeight = y1 - y0 + 1 + GUTTER * 2;
  const columns = Math.max(1, Math.min(pictures.length, Math.round(Math.sqrt((pictures.length * cellHeight) / cellWidth))));
  const width = columns * cellWidth, height = Math.ceil(pictures.length / columns) * cellHeight;
  const rgba = new Uint8Array(width * height * 4), facing = new Uint8Array(width * height * 2).fill(128);
  pictures.forEach((pic, n) => {
    const left = (n % columns) * cellWidth + GUTTER, top = Math.floor(n / columns) * cellHeight + GUTTER;
    const colours = pic.inks.map((ink) => ramps[ink]!.map(hex));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const from = y * w + x, ink = pic.ink[from]!;
      if (!ink) continue;
      const to = (top + y - y0) * width + left + x - x0;
      rgba.set(colours[ink - 1]![pic.tone[from]!]!, to * 4);
      rgba[to * 4 + 3] = 255;
      facing[to * 2] = 128 + pic.facing[from * 2]!;
      facing[to * 2 + 1] = 128 + pic.facing[from * 2 + 1]!;
    }
  });
  bleed(rgba, width);
  const plan = { cellWidth, cellHeight, originX: ROOM.x - x0 + GUTTER, originY: ROOM.y - y0 + GUTTER, columns, width, height, gaits };
  return { plan, rgba, facing };
}

/** Gives the empty pixels round each figure its edge's colour (still clear), so a softened edge never shows black. */
function bleed(rgba: Uint8Array, width: number): void {
  const pixels = new Uint32Array(rgba.buffer, rgba.byteOffset, rgba.length / 4);
  for (let pass = 0; pass < 2; pass++) {
    const was = pixels.slice();
    for (let i = width; i < pixels.length - width; i++) {
      if (was[i]) continue;
      const near = was[i - 1] || was[i + 1] || was[i - width] || was[i + width];
      // The last byte is how solid it is, on every machine browsers run on.
      if (near) pixels[i] = near & 0x00ffffff;
    }
  }
}
