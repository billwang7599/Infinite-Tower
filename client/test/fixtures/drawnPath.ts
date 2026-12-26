import { Logger, NullEngine, Scene, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import {
  BASE_STATS, Body, FighterStats, FIXED_DT, Health, newWielder, Player, PLAYER, PLAYER_LOOK, WAYS, Wielder, World,
  type PlayerAction, type SwingData, type Vec2, type WielderData,
} from "@infinite-tower/shared";
import { CHARGED_HEAVY } from "@infinite-tower/shared/fight";
import { BLADE_FROM_M } from "../../src/visuals/battle/blade.js";
import { setMotionClips } from "../../src/visuals/battle/clips/clip.js";
import { dropPerson, framePerson, newPerson, type PersonDrawing } from "../../src/visuals/battle/person/animation.js";
import type { ArenaScene } from "../../src/visuals/battle/scene.js";
import { WEAPON_LOOKS } from "../../src/visuals/battle/weapons.js";
import type { Sky } from "../../src/visuals/sky/sky.js";
import { playerDoing } from "./players.js";
import { swingAt } from "./swings.js";

/**
 * A 3D player as the game draws them, frame after frame: from the guard, through an attack (or a block, dodge or
 * stagger) and back. For each moment, where the hands and blades are in the fighter's own space, everything eased as
 * it is on screen.
 */
export type HeldIn = "one" | "two" | "shield" | "dual";
export const HELD_IN: Record<HeldIn, WielderData["hands"]> = {
  one: { rightHand: "sword", leftHand: null, active: "rightHand", oneHanded: true },
  two: { rightHand: "sword", leftHand: null, active: "rightHand" },
  shield: { rightHand: "sword", leftHand: "wooden-shield", active: "rightHand" },
  dual: { rightHand: "sword", leftHand: "sword", active: "rightHand" },
};
export interface Move { what: string; held: HeldIn; left?: boolean; swing?: SwingData; action?: PlayerAction; dodge?: Vec2; speed?: number; dead?: true; time: number }

const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as Sky;
const LEAD_TIME = 0.4, AFTER_TIME = 0.35, FPS = 60;

export const attacks = (held: HeldIn): Move[] => (["light", "heavy"] as const).flatMap((attack) => WAYS.flatMap((way) =>
  [false, true].map((left) => {
    const swing = swingAt(attack, way, 0);
    return { what: `${held}${left ? " left" : ""} ${attack} ${way}`, held, left, swing, time: swing.endAt * FIXED_DT };
  })));

export const others = (held: HeldIn): Move[] => [
  { what: `${held} block`, held, action: "block", time: 0.6 },
  { what: `${held} stagger`, held, action: "stagger", time: 0.6 },
  ...([[0, 1], [0, -1], [1, 0], [-1, 0]] as const).map(([x, z]): Move =>
    ({ what: `${held} dodge ${x},${z}`, held, action: "dodge", dodge: { x, z }, time: PLAYER.dodge.duration })),
  { what: `${held} walk`, held, speed: 3, time: 0.8 },
];

/** Burst strikes (a dash's, a leap's) and swings charged for a danger blow. */
export const specials = (held: HeldIn): Move[] => (["tb", "rl"] as const).flatMap((way) => {
  const swing = swingAt("heavy", way, 0), time = swing.endAt * FIXED_DT;
  return [
    ...([["dash", "dash"], ["leap", "run"]] as const).map(([name, kind]): Move =>
      ({ what: `${held} ${name} ${way}`, held, swing: { ...swing, burst: { kind, slide: false, speed: 8, x: 0, z: 1 } }, time })),
    { what: `${held} charged ${way}`, held, swing: { ...swing, move: CHARGED_HEAVY, charge: 30 }, time },
  ];
});

/** Beaten, from its guard. */
export const defeat = (held: HeldIn): Move => ({ what: `${held} defeat`, held, dead: true, time: 1.2 });

/** Plays `move`, telling `seen` of every frame (`t` s from the move's start). */
export function play(move: Move, seen: (p: PersonDrawing, t: number, node: TransformNode) => void): void {
  setMotionClips(true);
  Logger.LogLevels = Logger.NoneLogLevel;
  const scene = new Scene(new NullEngine()), node = new TransformNode("player", scene), world = new World(), e = world.spawn();
  const blend = { alpha: 1 }, ctx = { scene, sky, bows: new Map(), looks: new Map([[e, { current: PLAYER_LOOK }]]),
    battle: { blend }, pixel: { steps: null }, hitStops: new Map() } as unknown as ArenaScene;
  const hands = HELD_IN[move.held], held: WielderData["hands"] = !move.left ? hands
    : { ...hands, rightHand: hands.leftHand, leftHand: hands.rightHand, active: "leftHand" };
  world.add(e, Player, playerDoing("none", 0, "rl"));
  const body = world.add(e, Body, { pos: { x: 0, y: 0.9, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
  const health = world.add(e, Health, { hp: 100, max: 100, invuln: 0, hitstun: 0, flash: 0, regenDelay: 0, floor: 0,
    wear: 0, wearDelay: 0, guardBroken: 0, replyHold: 0, grind: 0 });
  world.add(e, FighterStats, BASE_STATS);
  const wielder = world.add(e, Wielder, newWielder(held, PLAYER.armReachM)), p = newPerson();
  const way = move.swing && move.swing.way !== "stab" ? move.swing.way : "rl", swing = move.swing && { ...move.swing };
  node.position.y = 0.9;
  for (let i = 0; i <= (LEAD_TIME + move.time + AFTER_TIME) * FPS; i++) {
    const t = i / FPS - LEAD_TIME, doing = t >= 0 && t < move.time, clock = Math.max(0, t) / FIXED_DT;
    if (swing) {
      swing.step = Math.floor(clock) + 1;
      blend.alpha = clock - Math.floor(clock);
      wielder.swing = doing && swing.step <= swing.endAt ? swing : null;
    }
    if (move.dead && t >= 0) health.hp = 0;
    body.vel.z = doing ? move.speed ?? 0 : 0;
    const action = !doing ? "none" : swing ? "attack" : move.action ?? "none";
    framePerson(p, ctx, node, world, e, 1 / FPS, { action, actionTime: doing ? t : LEAD_TIME + t,
      actionDir: { x: move.dodge?.x ?? 0, z: move.dodge?.z ?? 1 }, way, grounded: true, aim: { x: 0, z: 1 } },
    { left: action === "stagger" ? move.time - t : 0, of: move.time });
    seen(p, t, node);
  }
  dropPerson(p);
  scene.dispose();
}

/** Each move's hands: the grip, the blade's tip and its edge (m, and a unit way), every third frame. */
export type Paths = Record<string, number[][]>;
export function pathOf(move: Move): number[][] {
  const out: number[][] = [], tipM = BLADE_FROM_M + WEAPON_LOOKS.sword.blade.lengthM;
  let frame = 0;
  play(move, (p) => {
    if (frame++ % 3) return;
    const at: number[] = [], main = move.left ? "L" : "R", other = move.left ? "R" : "L";
    for (const s of move.held === "one" ? [main] : [main, other]) {
      const grip = p.model!.joints[`grip.${s as "R" | "L"}`].computeWorldMatrix(true);
      at.push(...grip.getTranslation().asArray(), ...Vector3.TransformCoordinates(new Vector3(0, tipM, 0), grip).asArray(),
        ...Vector3.TransformNormal(Vector3.Right(), grip).asArray());
    }
    out.push(at.map((n) => Math.round(n * 1e4) / 1e4));
  });
  return out;
}
export const allMoves = (held: HeldIn): Move[] => [...attacks(held), ...others(held)];

/** How far apart two paths are at their worst: the hands and tips (m), and the edges' ways. */
export function apart(now: number[][], was: number[][]): { atM: number; way: number; frame: number } {
  const worst = { atM: 0, way: 0, frame: 0 };
  now.forEach((at, i) => {
    for (let k = 0; k < at.length; k += 3) {
      const off = Math.hypot(at[k]! - was[i]![k]!, at[k + 1]! - was[i]![k + 1]!, at[k + 2]! - was[i]![k + 2]!);
      if (k % 9 === 6) worst.way = Math.max(worst.way, off);
      else if (off > worst.atM) Object.assign(worst, { atM: off, frame: i });
    }
  });
  return worst;
}

/** The furthest (m) an elbow goes in one frame past what its shoulder and hand do. */
export function elbowJump(move: Move): { overM: number; at: string } {
  const worst = { overM: 0, at: "" }, last: Partial<Record<"R" | "L", Vector3[]>> = {};
  play(move, (p, t) => {
    for (const s of ["R", "L"] as const) {
      const now = (["upper_arm", "forearm", "hand"] as const).map((j) =>
        p.model!.joints[`${j}.${s}`].computeWorldMatrix(true).getTranslation());
      const [shoulder, elbow, hand] = last[s] ? now.map((v, i) => Vector3.Distance(v, last[s]![i]!)) : [0, 0, 0];
      // Just built, it eases in from its rest pose first.
      const overM = t > -0.2 ? elbow! - Math.max(shoulder!, hand!) : 0;
      if (overM > worst.overM) Object.assign(worst, { overM, at: `${s} at ${t.toFixed(2)} s` });
      last[s] = now;
    }
  });
  return worst;
}
