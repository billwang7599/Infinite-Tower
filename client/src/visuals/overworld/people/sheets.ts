/**
 * Everyone's sheets, painted once for each look and gear and shared by all who wear it. They're asked for and come a
 * moment later: until then someone keeps what they had on, or shows in the cast's plain clothes.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { WornGear } from "@infinite-tower/shared";
import { wornKey } from "../../../gfx/look/worn/index.js";
import type { CastId } from "../../../gfx/people/cast.js";
import type { Sheet, SheetPlan } from "../../../gfx/people/sheet.js";
import { personMaterial } from "./material.js";

export interface PaintAsked { key: string; id: CastId; gear: WornGear }
export interface PaintDone { key: string; sheet: Sheet }

export interface Drawn { plan: SheetPlan; material: StandardMaterial }

/** Asks for a sheet to be painted; `done` comes later, once a sheet. */
export type Paint = (asked: PaintAsked, done: (sheet: Sheet) => void) => void;

/** Sheets nobody has on are kept for this many looks, for a sword put away and drawn again. */
const SPARE = 6;

const sheetKey = (id: CastId, gear: WornGear): string => `${id}|${wornKey(gear)}`;
export const PLAIN_PLAYER = sheetKey("player", {});

export class SheetShelf<T> {
  private readonly made = new Map<string, T>();
  private readonly asked = new Set<string>();
  private readonly users = new Map<string, number>();

  constructor(
    private readonly paint: Paint, private readonly make: (key: string, sheet: Sheet) => T, private readonly drop: (made: T) => void,
  ) {}

  /** Takes a sheet on for someone: counted until they let go of it. */
  take(id: CastId, gear: WornGear): string {
    const key = sheetKey(id, gear);
    this.users.set(key, (this.users.get(key) ?? 0) + 1);
    if (!this.made.has(key) && !this.asked.has(key)) {
      this.asked.add(key);
      this.paint({ key, id, gear }, (sheet) => {
        this.asked.delete(key);
        this.made.set(key, this.make(key, sheet));
        this.tidy();
      });
    }
    return key;
  }

  let(key: string): void {
    this.users.set(key, Math.max(0, (this.users.get(key) ?? 0) - 1));
    // Moved to the end, as the last to have been worn.
    const had = this.made.get(key);
    if (had) this.made.delete(key), this.made.set(key, had);
    this.tidy();
  }

  get(key: string): T | null {
    return this.made.get(key) ?? null;
  }

  private tidy(): void {
    const spare = [...this.made.keys()].filter((key) => !this.users.get(key));
    for (const key of spare.slice(0, Math.max(0, spare.length - SPARE))) {
      this.drop(this.made.get(key)!);
      this.made.delete(key);
    }
  }
}

/** Two painters, so a crowd coming into view is dressed sooner without taking the whole machine. */
const PAINTERS = 2;

function paintAway(): Paint {
  const waiting = new Map<string, (sheet: Sheet) => void>();
  const workers = Array.from({ length: PAINTERS }, () => {
    const worker = new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<PaintDone>) => {
      waiting.get(data.key)?.(data.sheet);
      waiting.delete(data.key);
      busy.set(worker, busy.get(worker)! - 1);
    };
    return worker;
  });
  const busy = new Map(workers.map((w) => [w, 0]));
  return (asked, done) => {
    waiting.set(asked.key, done);
    const worker = workers.reduce((a, b) => (busy.get(b)! < busy.get(a)! ? b : a));
    busy.set(worker, busy.get(worker)! + 1);
    worker.postMessage(asked);
  };
}

export type PeopleSheets = SheetShelf<Drawn>;

const shelves = new WeakMap<Scene, PeopleSheets>();

/** The scene's one shelf; the plain player's sheet is asked for with it and never let go. */
export function peopleSheets(scene: Scene): PeopleSheets {
  let shelf = shelves.get(scene);
  if (!shelf) {
    shelf = new SheetShelf<Drawn>(paintAway(), (key, sheet) => ({ plan: sheet.plan, material: personMaterial(scene, `person-${key}`, sheet) }),
      ({ material }) => material.dispose(false, true));
    shelves.set(scene, shelf);
    shelf.take("player", {});
  }
  return shelf;
}
