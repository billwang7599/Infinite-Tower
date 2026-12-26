import {
  actionDef, actionsOf, GROUPS, keysOf, MENUS, type Action, type Group, type KeyBindings, type KeyMap,
  type MenuAction,
} from "../settings/bindings.js";
import type { Buttons } from "./buttons.js";
import type { Keyboard } from "./keyboard.js";
import type { Mouse } from "./mouse.js";
import type { MouseSettings } from "../settings/mouse.js";
import { Store } from "../ui/store.js";

type OverworldAction = Action<"general" | "overworld">;
const BAG_ACTIONS = ["inventory", "character", "turnItem", "useItem", "openChat"] as const satisfies readonly OverworldAction[];
const CHANT_ACTIONS = [
  "chant", "dodge", "forward", "back", "left", "right",
] as const satisfies readonly Action<"general" | "battle">[];
const BATTLE_BAG_ACTIONS = [
  "inventory", "turnItem", "useItem", "dodge", "forward", "back", "left", "right", "openChat",
] as const satisfies readonly Action<Group>[];

interface LayerActions {
  title: MenuAction<"title">;
  creation: MenuAction<"creation">;
  settings: "menu";
  admin: MenuAction<"admin"> | "adminPanel";
  bag: MenuAction<"bag"> | (typeof BAG_ACTIONS)[number];
  chant: MenuAction<"chant"> | (typeof CHANT_ACTIONS)[number];
  battleBag: MenuAction<"battleBag"> | (typeof BATTLE_BAG_ACTIONS)[number];
  leaveArena: MenuAction<"leaveArena"> | "leave";
  dialogue: MenuAction<"dialogue"> | "interact";
  questbook: MenuAction<"questbook"> | "questbook";
  barber: MenuAction<"barber">;
  skillbook: MenuAction<"skillbook">;
  chat: MenuAction<"chat">;
  overworld: OverworldAction;
  battle: Action<"general" | "battle">;
}
export type Layer = keyof LayerActions;
export type ActionName = LayerActions[Layer];
type WorldAction = LayerActions["overworld" | "battle"];

const AXES = {
  x: ["left", "right"], z: ["back", "forward"], turn: ["turnLeft", "turnRight"], look: ["lookUp", "lookDown"],
  turnCamera: ["turnCameraLeft", "turnCameraRight"],
} as const satisfies Record<string, readonly [WorldAction, WorldAction]>;

// Held this far (a camera drag button), the mouse turns the camera instead. A drag button on another action too (the
// right one) does that as it's let go, and only if it never went this far: a click stays a click.
// One held still for `holdPolls` polls (ticks) that starts a hold (the heavy, which charges while held) starts it then,
// while still down, and from then on that press is the hold, never a drag. A tenth of a second: a heavy held a little
// longer than a click shows at once rather than a fifth of a second late, and a drag still moves before it.
export const DRAG = { startPx: 6, holdPolls: 6 } as const;
const HOLD_STARTS: readonly string[] = ["heavyAttack"];
const dragButtons = (group: "overworld" | "battle") =>
  (actionDef({ group, action: "dragCamera" }).mouse ?? []).map((b) => `Mouse${b}`);
const DRAG_BUTTONS: Partial<Record<Layer, readonly string[]>> = {
  overworld: dragButtons("overworld"), battle: dragButtons("battle"),
};

// A browser that also sends the Esc key that let go of the lock sends it about at once: it isn't a second Esc.
export const ESC_ECHO_MS = 250;

// After a flick, movement the same way is the same flick until the mouse rests restMs; turning away flicks at once.
export const FLICK = { distancePx: 40, windowMs: 150, restMs: 100 } as const;
// By screen angle in equal steps from moving right, clockwise (y grows down).
const FLICKS = ["right", "down", "left", "up"] as const;
export type Flick = (typeof FLICKS)[number];

export interface Polled {
  held: ReadonlySet<WorldAction>;
  pressed: readonly WorldAction[];
  flicks: readonly Flick[];
  move: { x: number; z: number };
  turn: number;
  look: number;
  dragging: boolean;
  /** Scroll wheel notches since the last poll, + out (toward you). */
  zoom: number;
}

// Returning false leaves the key to the page.
type Handler = (repeat: boolean) => boolean | void;

// A key on actions in two groups (R: turn an item, or chant) means the first group's that the layer keeps.
const GROUPS_OF: Partial<Record<Layer, readonly Group[]>> = {
  settings: ["general"], admin: ["general"], bag: ["overworld"], overworld: ["overworld"], battle: ["battle"],
  chant: ["battle"], battleBag: ["overworld", "battle"], leaveArena: ["battle"], dialogue: ["overworld", "battle"],
  questbook: ["general"],
};
const KEPT: Partial<Record<Layer, readonly ActionName[]>> = {
  settings: ["menu"], admin: ["adminPanel"], bag: BAG_ACTIONS, chant: CHANT_ACTIONS, battleBag: BATTLE_BAG_ACTIONS,
  leaveArena: ["leave"], dialogue: ["interact"], questbook: ["questbook"],
};
const FIXED = new Map(Object.entries(MENUS).map(([layer, actions]) => [layer as Layer, new Map(
  Object.entries<readonly string[]>(actions).flatMap(([action, keys]) => keys.map((k) => [k, action as ActionName])),
)]));
// Only these read held keys and taps: under a screen or the overworld's bag you stand still. The fight holds a
// chanter, and anyone in the bag, still.
const WORLD: readonly Layer[] = ["overworld", "battle", "chant", "battleBag"];
// Keys the browser would otherwise use in the world (scrolling, moving focus, Firefox's quick find).
const SWALLOW = new Set([
  "Space", "Semicolon", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab", "Quote", "Slash",
]);

export class Actions {
  readonly pointer = new Store<{ locked: boolean }>({ locked: false });
  /** The layer on top, for screens that show what a key would do (the Interact prompt). */
  readonly layer = new Store<{ top: Layer }>({ top: "title" });
  private layers: readonly Layer[] = ["title"];
  private needsPointer = false;
  private escapedAtMs = -Infinity;
  private readonly handlers = new Set<{ action: ActionName; handle: Handler }>();
  private readonly devices: readonly Buttons[];
  private mapped: KeyMap | null = null;
  private readonly maps = {} as Record<Group, Map<string, string>>;
  private flicks: Flick[] = [];
  private sweep: { dx: number; dy: number; atMs: number }[] = [];
  private flickedWay: { x: number; y: number } | null = null;
  private lastMoveMs = -Infinity;
  private drag = { travelPx: 0, turning: false };
  private dragged = false;
  private freeLook = false;
  private look = { dx: 0, dy: 0 };
  private zoom = 0;
  /** Drag buttons on another action too, pressed (in this order) and not yet let go. */
  private clicks = new Map<string, { order: number; polls: number; held: boolean }>();

  constructor(
    private readonly bindings: KeyBindings, private readonly keyboard: Keyboard, private readonly mouse: Mouse,
    private readonly mouseSettings: MouseSettings,
  ) {
    this.devices = [keyboard, mouse];
    keyboard.listen((key, repeat, shift) => {
      if (key === "Escape" && Date.now() - this.escapedAtMs < ESC_ECHO_MS) return true;
      return this.keydown(key, repeat, shift);
    });
    keyboard.onRelease((key) => {
      if (key === "Escape") mouse.lockIfDue();
      this.fitMouse();
      return key !== null && this.top === "overworld" && this.of("overworld", key) === "freePointer";
    });
    mouse.onMove((dx, dy, atMs) => this.moved(dx, dy, atMs));
    mouse.onLock((locked, byPlayer) => {
      this.pointer.set({ locked });
      if (!byPlayer) return;
      this.escapedAtMs = Date.now();
      this.keydown("Escape", false);
    });
    mouse.onWheel((notches) => {
      if (this.dragButtons().length > 0) this.zoom += notches;
    });
  }

  /**
   * Bottom first; only the top one gets keys. `needsPointer`: something to click is up that leaves the keys to the
   * world (the character panel, a duel challenge), so the overworld frees the pointer for it.
   */
  setLayers(layers: readonly Layer[], needsPointer = false): void {
    const same = layers.length === this.layers.length && layers.every((l, i) => l === this.layers[i]);
    if (same && needsPointer === this.needsPointer) return;
    this.needsPointer = needsPointer;
    if (same) {
      this.fitMouse();
      return;
    }
    this.layers = layers;
    this.layer.set({ top: this.top });
    for (const d of this.devices) d.clearPressed();
    this.flicks = [];
    this.look = { dx: 0, dy: 0 };
    this.zoom = 0;
    this.clicks.clear();
    this.freeLook = false;
    this.fitMouse();
  }

  /**
   * Whether the game wants the mouse now: always in a fight; walking the overworld, only with Auto mouse lock on, with
   * nothing up to click and the free-pointer key not held.
   */
  private fitMouse(): void {
    const { autoLock } = this.mouseSettings.get(), walking = this.top === "overworld";
    const wanted = this.top === "battle" || (walking && autoLock && !this.needsPointer && !this.freeing);
    // Chrome and Firefox let go of a lock taken while Esc is down as it comes up: Esc closing a screen locks after.
    this.mouse.setLockable(wanted, { autoLock, raw: walking, loose: walking }, this.keyboard.held.has("Escape"));
  }

  private get freeing(): boolean {
    return [...this.keyboard.held].some((key) => this.of("overworld", key) === "freePointer");
  }

  /**
   * Whether the action's keys reach the world (the overworld or the fight) now: false while a screen over it (the bag,
   * a dialogue, the settings…) takes or swallows them. The same rule `keydown` goes by.
   */
  worldHears(action: ActionName): boolean {
    const layer = this.top;
    if (!WORLD.includes(layer) || !(KEPT[layer]?.includes(action) ?? true)) return false;
    return ["general" as const, ...(GROUPS_OF[layer] ?? [])].some((g) => actionsOf(g).some((r) => r.action === action));
  }

  on(action: ActionName, handle: Handler): () => void {
    const handler = { action, handle };
    this.handlers.add(handler);
    return () => void this.handlers.delete(handler);
  }

  captureKey(take: (key: string) => boolean): () => void {
    return this.keyboard.captureKey(take);
  }

  // Once per tick: it clears the presses.
  poll(): Polled {
    const presses: [WorldAction, number][] = [];
    for (const d of this.devices) {
      for (const [key, order] of d.presses) {
        const action = this.worldAction(key);
        if (d === this.mouse && action && action !== "dragCamera" && this.dragButtons().includes(key)) {
          this.clicks.set(key, { order, polls: 0, held: false });
        } else if (action) presses.push([action, order]);
      }
    }
    for (const [key, click] of this.clicks) {
      const action = this.worldAction(key);
      if (this.mouse.held.has(key)) {
        click.polls++;
        if (action && !click.held && !this.drag.turning && HOLD_STARTS.includes(action)
          && click.polls >= DRAG.holdPolls) {
          click.held = true;
          presses.push([action, click.order]);
        }
        continue;
      }
      this.clicks.delete(key);
      if (action && !this.drag.turning && !click.held) presses.push([action, click.order]);
    }
    const flicks = this.flicks, zoom = this.zoom;
    const dragging = this.dragged || (this.drag.turning && this.dragHeld());
    for (const d of this.devices) d.clearPressed();
    this.flicks = [];
    this.dragged = false;
    this.zoom = 0;
    if (!this.dragHeld()) this.drag = { travelPx: 0, turning: false };
    const pressed = presses.sort((a, b) => a[1] - b[1]).map(([action]) => action);
    const held = this.heldActions();
    const axis = (name: keyof typeof AXES) => Number(held.has(AXES[name][1])) - Number(held.has(AXES[name][0]));
    return {
      held, pressed, flicks, move: { x: axis("x"), z: axis("z") }, turn: axis("turn") + axis("turnCamera"),
      look: axis("look"), dragging, zoom,
    };
  }

  // Every frame, not per tick: movement is an amount, so a snapshot would count it again.
  lookDelta(): { dx: number; dy: number } {
    const delta = this.look;
    this.look = { dx: 0, dy: 0 };
    return this.dragButtons().length > 0 ? delta : { dx: 0, dy: 0 };
  }

  setFreeLook(on: boolean): void {
    this.freeLook = on;
  }

  private dragButtons(): readonly string[] {
    return DRAG_BUTTONS[this.top] ?? [];
  }

  private dragHeld(): boolean {
    return this.dragButtons().some((b) => this.mouse.held.has(b));
  }

  private heldActions(): Set<WorldAction> {
    return new Set(this.devices.flatMap((d) => [...d.held].flatMap((key) => this.worldAction(key) ?? [])));
  }

  private moved(dx: number, dy: number, atMs: number): void {
    const dragHeld = this.dragHeld(), locked = this.mouse.locked;
    if (dragHeld) this.dragBy(dx, dy);
    const turns = (dragHeld && this.drag.turning) || (locked && (this.freeLook || this.top === "overworld"));
    if (turns) this.look = { dx: this.look.dx + dx, dy: this.look.dy + dy };
    if (turns || dragHeld || !locked || this.top !== "battle") {
      this.sweep = [];
      return;
    }
    if (atMs - this.lastMoveMs > FLICK.restMs) this.flickedWay = null;
    this.lastMoveMs = atMs;
    const way = this.flickedWay;
    if (way && dx * way.x + dy * way.y > 0) return;
    this.sweep = this.sweep.filter((m) => atMs - m.atMs < FLICK.windowMs);
    this.sweep.push({ dx, dy, atMs });
    const x = this.sweep.reduce((sum, m) => sum + m.dx, 0), y = this.sweep.reduce((sum, m) => sum + m.dy, 0);
    const length = Math.hypot(x, y);
    if (length < FLICK.distancePx / this.mouseSettings.get().flickSensitivity) return;
    const turn = (2 * Math.PI) / FLICKS.length;
    const flicked = FLICKS[(Math.round(Math.atan2(y, x) / turn) + FLICKS.length) % FLICKS.length];
    if (flicked) this.flicks.push(flicked);
    this.flickedWay = { x: x / length, y: y / length };
    this.sweep = [];
  }

  private dragBy(dx: number, dy: number): void {
    const drag = this.drag;
    drag.travelPx += Math.hypot(dx, dy);
    // The held check last: only a drag far enough to start turning looks through the clicks.
    if (!drag.turning && drag.travelPx >= DRAG.startPx && ![...this.clicks.values()].some((click) => click.held)) {
      drag.turning = true;
      this.mouse.lockWhileHeld(this.dragButtons());
    }
    if (drag.turning) this.dragged = true;
  }

  private get top(): Layer {
    return this.layers.at(-1)!;
  }

  private of(layer: Layer, key: string): ActionName | undefined {
    const fixed = FIXED.get(layer)?.get(key);
    if (fixed) return fixed;
    for (const group of GROUPS_OF[layer] ?? []) {
      const action = this.actionOf(group, key) as ActionName | undefined;
      if (action && (KEPT[layer]?.includes(action) ?? true)) return action;
    }
    return undefined;
  }

  private actionOf(group: Group, key: string): string | undefined {
    const bindings = this.bindings.get();
    if (bindings !== this.mapped) {
      this.mapped = bindings;
      for (const g of GROUPS) {
        this.maps[g] = new Map();
        for (const ref of actionsOf(g)) {
          for (const k of keysOf(bindings, ref)) this.maps[g].set(k, ref.action);
          // A button on two actions (the right one: heavy attack, and dragging the camera) clicks the first.
          for (const b of actionDef(ref).mouse ?? []) {
            const button = `Mouse${b}`;
            if (!this.maps[g].has(button)) this.maps[g].set(button, ref.action);
          }
        }
      }
    }
    return this.maps.general.get(key) ?? this.maps[group].get(key);
  }

  private worldAction(key: string): WorldAction | undefined {
    if (!WORLD.includes(this.top) || FIXED.get(this.top)?.has(key)) return undefined;
    return this.of(this.top, key) as WorldAction | undefined;
  }

  /** A menu may give a key with Shift a meaning of its own ("Shift+Tab"); anywhere else Shift changes nothing. */
  private keydown(key: string, repeat: boolean, shift = false): boolean {
    const layer = this.top;
    const action = (shift ? FIXED.get(layer)?.get(`Shift+${key}`) : undefined) ?? this.of(layer, key);
    let used = WORLD.includes(layer) && SWALLOW.has(key);
    if (layer === "overworld") {
      this.fitMouse();
      // Alt alone opens Windows' menu, and with a walk key a browser's (Alt+D: the address bar).
      if (this.freeing && action !== undefined) used = true;
    }
    if (key !== "Escape") this.mouse.lockIfRefused();
    for (const { action: wanted, handle } of [...this.handlers]) {
      if (wanted === action && handle(repeat) !== false) used = true;
    }
    return used;
  }
}
