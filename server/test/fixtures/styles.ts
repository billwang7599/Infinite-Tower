/**
 * Ways a player fights a beast, stepped headless and seeded (the beasts' mash tests and the tuning scratch runs): a
 * masher, a beginner who blocks and hits back, a sloppy beginner with human reaction times, and the experts who meet
 * or dodge. Each sees only what a player could see (the beast's state and how long it has been in it), never its
 * rolls, and none acts on a wind-up sooner than its own reaction time.
 */
import {
  Body, emptyEquipment, Enemy, FIXED_DT, Health, IDLE_INPUT, Stamina, Wielder, type EnemyDef, type EnemyState,
  type PlayerInputData, type Way, type WeaponId,
} from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight } from "@infinite-tower/shared/fight";
import { setupWith } from "./fight.js";

export type Style = "masher" | "blocker" | "beginner" | "meeter" | "dodger";
export const STYLES: readonly Style[] = ["masher", "blocker", "beginner", "meeter", "dodger"];

/** A beast's wind-up states, each with the state its attack goes live in. */
const WINDUPS: Partial<Record<EnemyState, EnemyState>> = {
  lungeWindup: "lunge", pounceWindup: "pounce", chargeWindup: "charge", slamWindup: "slam", sweepWindup: "sweep",
};
const LIVE = new Set<EnemyState>(["lunge", "pounce", "charge", "slam", "sweep"]);
/** Its openings: what a player who waits for one hits into. */
const OPEN = new Set<EnemyState>([
  "lungeRecover", "pounceRecover", "pounceHop", "chargeRecover", "slamRecover", "sweepRecover", "staggered", "stunned",
]);
const MIX: Way[] = ["lr", "tb", "rl", "bt"];
/** A masher clicks from this far off (m). */
const MASH_FROM_M = 4;
/** How much a dodge leans back, off its sideways line. */
const DODGE_BACK = Number(process.env.DODGE_BACK ?? 0.3);

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

export interface Outcome { won: boolean; seconds: number; hpLost: number; meets: number; timeout: boolean }

export interface PlayOptions {
  weapon?: WeaponId;
  /** Seconds before a fight that hasn't ended counts as lost. */
  seconds?: number;
  /** Called after each step with the input it was given (for tracing). */
  onStep?: (fight: Fight, input: PlayerInputData) => void;
}

/** A light pressed when the beast's attack will arrive in this long: the light's own wind-up, then a beat. */
function lightLiveTime(weapon: WeaponId): number {
  const fight = fightFor(PROBE, 1, weapon), me = fight.players[0]!;
  fight.step([{ ...IDLE_INPUT, attack: "light", way: "lr" }]);
  const swing = fight.world.require(me, Wielder).swing!;
  return (swing.liveAt - swing.step) * FIXED_DT;
}
const PROBE: EnemyDef = { ...setupWith().enemies[0]!.def, attacks: {} };

function fightFor(def: EnemyDef, seed: number, weapon: WeaponId): Fight {
  const setup = setupWith(def), me = setup.players[0]!;
  return new Fight({
    ...setup, players: [{ ...me, gear: { ...me.gear, equipment: { ...emptyEquipment(), rightHand: weapon } } }],
    enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }],
  });
}

/** One fight of `style` against `def`. */
export function play(def: EnemyDef, style: Style, seed: number, options: PlayOptions = {}): Outcome {
  const weapon = options.weapon ?? "sword", fight = fightFor(def, seed, weapon), w = fight.world;
  const me = fight.players[0]!, foe = fight.enemies[0]!, r = rng(seed * 9973 + style.length);
  const hp0 = w.require(me, Health).hp, liveIn = lightLiveTime(weapon);
  // What it has seen of the current attack: when its wind-up started, and this player's reaction to it.
  let seenState: EnemyState = "approach", seenAt = 0, react = 0, miss = false, acted = false;
  let string = 0, restUntil = 0, meets = 0;
  const maxSteps = Math.round((options.seconds ?? 90) / FIXED_DT);
  while (fight.outcome.state === "fighting" && fight.steps < maxSteps) {
    const n = fight.steps, enemy = w.require(foe, Enemy), state = enemy.state;
    const at = w.require(me, Body).pos, it = w.require(foe, Body).pos;
    const dx = it.x - at.x, dz = it.z - at.z, d = Math.hypot(dx, dz) || 1;
    const input: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: dx / d, aimZ: dz / d };
    const near = d < 2.3, mine = w.require(me, Wielder).swing, stamina = w.require(me, Stamina).value;
    if (state !== seenState) {
      if (WINDUPS[state]) {
        seenAt = n; acted = false;
        // Human reaction times: an expert's 0.2 s, a beginner's 0.25 to 0.45 s, and now and then none at all.
        react = style === "beginner" ? 0.25 + 0.2 * r() : style === "blocker" ? 0.3 : 0.2;
        miss = style === "beginner" && r() < 0.25;
      }
      seenState = state;
    }
    const sinceSeen = (n - seenAt) * FIXED_DT, windup = WINDUPS[state];
    const threat = (windup !== undefined || LIVE.has(state)) && sinceSeen >= react && !miss;
    const walkIn = () => { if (d > 1.7) Object.assign(input, { moveX: dx / d, moveZ: dz / d }); };
    const swingAt = () => {
      if (!mine && near && stamina > 25) Object.assign(input, { attack: "light", way: MIX[string++ % 4] });
    };
    switch (style) {
      case "masher":
        // Clicks as fast as the keys go once it's anywhere near, whatever the beast does.
        walkIn();
        if (d < MASH_FROM_M) Object.assign(input, { attack: n % 2 === 0 ? "light" : null, way: n % 4 < 2 ? "lr" : "rl" });
        break;
      case "blocker":
      case "beginner":
        if (threat) { input.block = true; break; }
        walkIn();
        if (style === "blocker") {
          // Waits for an opening, then two cuts.
          if (OPEN.has(state) || (state === "approach" && enemy.stateTime < 0.3)) { if (string % 3 < 2) swingAt(); }
          else if (!mine) string = 0;
        } else if (n >= restUntil) {
          // Swings strings of one to three whenever it's close, opening or not, resting in between.
          if (!mine && near) {
            swingAt();
            if (string % 3 === 0 || r() < 0.4) restUntil = n + Math.round((0.4 + r()) / FIXED_DT);
          }
        }
        break;
      case "meeter":
      case "dodger": {
        walkIn();
        if (windup || LIVE.has(state)) {
          const arrives = arrival(enemy.def, state, enemy.stateTime, d);
          if (!acted && sinceSeen >= react && arrives !== null) {
            const meetable = meetableNow(enemy.def, state);
            if (style === "meeter" && meetable && arrives <= liveIn + 0.04) {
              Object.assign(input, { attack: "light", way: MIX[string++ % 4] }); acted = true;
            } else if ((style === "dodger" || !meetable) && arrives <= 0.08) {
              // Off to the side and back, out of its line.
              const sx = -dz / d - DODGE_BACK * dx / d, sz = dx / d - DODGE_BACK * dz / d, sl = Math.hypot(sx, sz);
              Object.assign(input, { dodge: true, moveX: sx / sl, moveZ: sz / sl }); acted = true;
            }
          }
          break;
        }
        // Two cuts into each opening, never a string.
        if (OPEN.has(state)) { if (string % 3 < 2) swingAt(); }
        else if (!mine) string = 0;
        break;
      }
    }
    fight.step([input]);
    options.onStep?.(fight, input);
    for (const ev of fight.events) if (ev.type === "meet" && ev.by === me) meets++;
  }
  return {
    won: fight.outcome.state === "won", seconds: fight.steps * FIXED_DT, hpLost: hp0 - w.require(me, Health).hp,
    meets, timeout: fight.steps >= maxSteps,
  };
}

/** Seconds until the attack under way reaches a player `d` away, as a player would judge it; null: can't tell. */
function arrival(def: EnemyDef, state: EnemyState, stateTime: number, d: number): number | null {
  const a = def.attacks;
  switch (state) {
    case "lungeWindup": return a.lunge!.windup - stateTime;
    case "pounceWindup": return a.pounce!.windup - stateTime + Math.max(0, d - 1.6) / a.pounce!.speed;
    case "pounce": return Math.max(0, d - 1.6) / a.pounce!.speed;
    case "slamWindup": return a.slam!.windup - stateTime;
    case "sweepWindup": return a.slam!.sweep.windup - stateTime;
    case "charge": return Math.max(0, d - 2) / a.charge!.speed;
    default: return null;
  }
}

function meetableNow(def: EnemyDef, state: EnemyState): boolean {
  const a = def.attacks;
  if (state === "lungeWindup") return a.lunge?.meet !== undefined;
  if (state === "pounceWindup" || state === "pounce") return a.pounce?.meet !== undefined;
  if (state === "sweepWindup") return a.slam?.sweep.meet !== undefined;
  return false;
}

/** `runs` seeded fights: wins, mean seconds and HP lost over all of them, and of the wins alone. */
export function tally(def: EnemyDef, style: Style, seeds: readonly number[], options: PlayOptions = {}) {
  const runs = seeds.map((seed) => play(def, style, seed, options));
  const won = runs.filter((x) => x.won), mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
  return {
    wins: won.length, runs: runs.length, seconds: mean(won.map((x) => x.seconds)), hpLost: mean(won.map((x) => x.hpLost)),
    meets: mean(runs.map((x) => x.meets)), timeouts: runs.filter((x) => x.timeout).length,
  };
}
