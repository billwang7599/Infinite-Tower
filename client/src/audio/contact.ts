/**
 * What every contact sounds like, in layers: the blade's (cut or ring), the body's (by what it's made of), and a
 * tail for the big ones (a deep thump, a crack, a toll). Each is told apart with eyes shut, each stronger than the
 * one before: light hit, heavy hit, block, perfect block (a bright bell), parry (steel ringing higher as a rally
 * chains), two heavies grinding, a guard breaking, the big blow, a danger move landing, a kill. The big ones duck the
 * rest for a moment, so they win.
 */
import { Enemy, weaponItemIn, Wielder, type Entity, type Vec2, type World } from "@infinite-tower/shared";
import type { FightEvent } from "@infinite-tower/shared/fight";
import { dangerBlow, killed, materialOf, type Material } from "../fight/bodies.js";
import { nextRally, type Rally } from "../fight/rally.js";
import type { SoundName } from "./sounds.js";

export interface Layer { sound: SoundName; rate?: number; gain?: number; lowpassHz?: number }
/** `duckS`: how long everything else is pushed down under it. */
export interface Contact { layers: Layer[]; duckS?: number }

const BODY: Record<Material, Layer[]> = {
  flesh: [{ sound: "hit-body", gain: 0.7 }],
  fur: [{ sound: "hit-body", gain: 0.95, rate: 0.88 }],
  scales: [{ sound: "hit-body", gain: 0.6 }, { sound: "block", rate: 1.7, gain: 0.55 }],
  metal: [{ sound: "parry", rate: 1.6, gain: 0.4 }, { sound: "block", rate: 1.15, gain: 0.6 }],
  wood: [{ sound: "block", rate: 0.72, gain: 1 }],
  stone: [{ sound: "block", rate: 0.5, gain: 1.1 }, { sound: "hit-body", rate: 0.6, gain: 0.6, lowpassHz: 700 }],
  slime: [{ sound: "impact-water", rate: 0.85, gain: 0.85 }, { sound: "hit-body", gain: 0.5, lowpassHz: 900 }],
};
// The blade's cut, muffled by fur and slime.
const CUT_LOWPASS: Partial<Record<Material, number>> = { fur: 2600, slime: 1800 };

export { nextRally, RALLY_GAP_S, RALLY_MOST_HEAT, type Rally } from "../fight/rally.js";

export type Weight = "light" | "heavy" | "stab";

export function hitLayers(how: {
  weight: Weight; material: Material; weapon: boolean; blow?: boolean; danger?: boolean; kill?: boolean;
}): Contact {
  const { weight, material, weapon } = how, lowpassHz = CUT_LOWPASS[material];
  const heavy = weight === "heavy";
  const layers: Layer[] = weapon
    ? [
      { sound: "hit-blade", rate: heavy ? 0.82 : weight === "stab" ? 1.25 : 1.08, gain: heavy ? 1 : 0.75, lowpassHz },
      ...BODY[material].map((l) => heavy ? { ...l, rate: (l.rate ?? 1) * 0.82, gain: (l.gain ?? 1) * 1.25 } : l),
    ]
    : [{ sound: "hit-body", gain: heavy ? 1.1 : 0.9, rate: heavy ? 0.85 : 1 }];
  if (heavy) layers.push({ sound: "thump", gain: 0.75 });
  let duckS: number | undefined;
  if (how.blow) {
    layers.push({ sound: "crack", gain: 0.8 }, { sound: "thump", gain: 1.1, rate: 0.85 });
    duckS = 0.35;
  }
  if (how.danger) {
    layers.push({ sound: "slam", rate: 0.75, gain: 0.8 }, { sound: "thump", gain: 1.2, rate: 0.75 });
    duckS = 0.45;
  }
  if (how.kill) {
    layers.push({ sound: "toll", gain: 0.9 });
    duckS = 0.6;
  }
  return duckS ? { layers, duckS } : { layers };
}

export function blockLayers(how: { perfect?: boolean; broken?: boolean; steel: boolean }): Contact {
  if (how.perfect) return { layers: [{ sound: "block", rate: 1.15, gain: 0.6 }, { sound: "bell", gain: 0.75 }] };
  const layers: Layer[] = how.steel
    ? [{ sound: "block", gain: 1 }, { sound: "parry", rate: 1.7, gain: 0.28 }]
    : [{ sound: "block", gain: 0.9 }, { sound: "hit-body", gain: 0.6, lowpassHz: 1200 }];
  if (how.broken) return { layers: [...layers, ...breakLayers().layers], duckS: 0.35 };
  return { layers };
}

/** A parry: steel on steel, ringing higher and fuller as the rally heats. */
export function parryLayers(heat: number): Contact {
  const layers: Layer[] = [
    { sound: "parry", rate: 1 + 0.07 * heat, gain: 0.85 + 0.07 * heat },
    { sound: "thump", gain: 0.3 + 0.08 * heat, rate: 1.3 },
  ];
  if (heat >= 2) layers.push({ sound: "bell", rate: 0.7 + 0.08 * heat, gain: 0.12 * heat });
  return heat >= 3 ? { layers, duckS: 0.2 } : { layers };
}

export const clashLayers = (): Contact =>
  ({ layers: [{ sound: "parry", rate: 1.3, gain: 0.75 }, { sound: "block", rate: 1.25, gain: 0.5 }] });

/** A mashed cut beaten aside by a beast's attack: one short, dull clank of a blade glancing off, quieter than any
 * read's sound (a meet's deep thud, a parry's ring, a perfect block's bell). */
export const deflectLayers = (): Contact => ({ layers: [{ sound: "hit-blade", rate: 1.35, gain: 0.4, lowpassHz: 1500 }] });

export const grindLayers = (): Contact => ({
  layers: [{ sound: "grind", gain: 0.8 }, { sound: "parry", rate: 0.55, gain: 1 }, { sound: "thump", gain: 0.5 }],
  duckS: 0.25,
});

export const breakLayers = (): Contact => ({
  layers: [{ sound: "crack", gain: 1 }, { sound: "guard-break", gain: 1 }, { sound: "thump", gain: 0.9 }],
  duckS: 0.35,
});

const wields = (world: World, e: Entity) => {
  const hands = world.get(e, Wielder)?.hands;
  return !!hands && !!weaponItemIn(hands);
};

function weightOf(world: World, by: Entity): Weight {
  const swing = world.get(by, Wielder)?.swing;
  if (swing?.way === "stab") return "stab";
  if (swing?.attack === "heavy") return "heavy";
  // A beast's big moves (a rush, a pounce, a stomp) land as heavies.
  const state = world.get(by, Enemy)?.state;
  return state === "charge" || state === "pounce" || state === "slam" || state === "sweep" ? "heavy" : "light";
}

export interface Placed extends Contact { at: Vec2 | null }

/** The layers for one fight event, or null for one that isn't a contact. `rally` is the fight's, kept across calls. */
export function contactOf(
  ev: FightEvent, world: World, at: (e: Entity) => Vec2 | null, rally: { now: Rally | null }, step: number,
): Placed | null {
  switch (ev.type) {
    case "hit": return {
      at: at(ev.target),
      ...hitLayers({
        weight: weightOf(world, ev.by), material: materialOf(world, ev.target), weapon: ev.weapon,
        blow: ev.blow, danger: dangerBlow(world, ev.by), kill: killed(world, ev.target),
      }),
    };
    case "block": return { at: at(ev.target), ...blockLayers({ ...ev, steel: wields(world, ev.by) }) };
    case "parry":
      if (ev.grind) return { at: at(ev.by), ...grindLayers() };
      if (ev.clash) return { at: at(ev.by), ...clashLayers() };
      rally.now = nextRally(rally.now, step);
      return { at: at(ev.by), ...parryLayers(rally.now.heat) };
    case "guardBreak": return { at: at(ev.target), ...breakLayers() };
    case "beatenAside": return { at: at(ev.by), ...deflectLayers() };
    default: return null;
  }
}
