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
import { newPainter, paintersOf } from "./painters.js";

export interface PaintAsked { key: string; id: CastId; gear: WornGear }
/** No sheet if it couldn't be painted. */
export interface PaintDone { key: string; sheet: Sheet | null }

export interface Drawn { plan: SheetPlan; material: StandardMaterial }

/** Asks for a sheet to be painted; `done` comes later, once a sheet, with none if it couldn't be. */
export type Paint = (asked: PaintAsked, done: (sheet: Sheet | null) => void) => void;

/** How often a sheet is tried before it's given up. */
const TRIES = 2;

/** Sheets nobody has on are kept for this many looks, for a sword put away and drawn again. */
const SPARE = 6;

const sheetKey = (id: CastId, gear: WornGear): string => `${id}|${wornKey(gear)}`;
export const PLAIN_PLAYER = sheetKey("player", {});

export class SheetShelf<T> {
  private readonly made = new Map<string, T>();
  private readonly asked = new Set<string>();
  private readonly lost = new Set<string>();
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
      this.lost.delete(key);
      this.ask({ key, id, gear }, TRIES);
    }
    return key;
  }

  private ask(asked: PaintAsked, tries: number): void {
    const { key } = asked;
    this.paint(asked, (sheet) => {
      if (!sheet && tries > 1) return this.ask(asked, tries - 1);
      this.asked.delete(key);
      if (!sheet) return void this.lost.add(key);
      this.made.set(key, this.make(key, sheet));
      this.tidy();
    });
  }

  /** Whether it was tried and couldn't be painted. */
  failed(key: string): boolean {
    return this.lost.has(key);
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

export type PeopleSheets = SheetShelf<Drawn>;

const shelves = new WeakMap<Scene, PeopleSheets>();

/** The scene's one shelf; the plain player's sheet is asked for with it and never let go. */
export function peopleSheets(scene: Scene): PeopleSheets {
  let shelf = shelves.get(scene);
  if (!shelf) {
    shelf = new SheetShelf<Drawn>(paintersOf(newPainter), (key, sheet) => ({ plan: sheet.plan, material: personMaterial(scene, `person-${key}`, sheet) }),
      ({ material }) => material.dispose(false, true));
    shelves.set(scene, shelf);
    shelf.take("player", {});
  }
  return shelf;
}
