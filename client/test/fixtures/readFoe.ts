import { NullEngine, Ray, Scene, StandardMaterial, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import {
  BASE_STATS, Body, Enemy, FIXED_DT, FighterStats, Health, newWielder, Player, PLAYER_LOOK, Skilled, strikeDamage,
  wayStepsAfter, WEAPONS, Wielder, windupTime, World, type AttackKind, type EnemyData, type Entity, type MeleeWeapon,
  type SkilledData, type SwingData, type Vec3, type Way,
} from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { arenaCamera, type ArenaView, type CameraTuning } from "../../src/modes/battle/camera.js";
import { Blend, type BattleContext } from "../../src/modes/battle/context.js";
import { LocalPlayer } from "../../src/modes/components.js";
import { Quaternion } from "@babylonjs/core";
import { BLADE_FROM_M, holdBlade, holdingOf } from "../../src/visuals/battle/blade.js";
import { reachArms } from "../../src/visuals/battle/person/animation.js";
import { personPose, POSED_JOINTS } from "../../src/visuals/battle/person/pose.js";
import { MOTIONS } from "../../src/visuals/battle/weapons.js";
import { headBall, headMeshes, headSeenGoal } from "../../src/visuals/battle/selfFade.js";
import { buildPerson, personBuild } from "../../src/visuals/battle/person/model.js";
import { wearOf } from "../../src/visuals/battle/person/worn.js";
import type { ArenaScene } from "../../src/visuals/battle/scene.js";
import { WEAPON_LOOKS } from "../../src/visuals/battle/weapons.js";
import { koboldGreatswordVisual } from "../../src/visuals/enemies/kobold-greatsword/animation.js";
import { koboldSwordsmanVisual } from "../../src/visuals/enemies/kobold-swordsman/animation.js";
import type { PersonMesh } from "../../src/visuals/battle/person/mesh.js";
import { posedCopy } from "./modelledBody.js";
import { playerDoing } from "./players.js";

// Where a locked Kobold's wind-up goes behind the player: its head, both hands and its blade's hilt and tip, projected
// from the battle camera's eye and picked against the real meshes, counted apart for your body (and backpack) and for
// your head. Picking can't say how much shows through a see-through head; that's measured from pixels in the browser.
// And, for the blade, how long it looks on screen: pointed straight at the eye, a blade shrinks to its hilt.

/** The player's middle (PLAYER.height / 2) and a Kobold's (its radius: its model hangs that far under). */
const CENTER_M = 0.7;
const KOBOLD_CENTER_M = 0.5;
const KOBOLD_STRENGTH = 8;
/** Both Kobolds' heightM (server/src/core/enemies). */
const KOBOLD_HEIGHT_M = 1.3;
const ARM_REACH_M = 0.8;
const PER_SEC = 60;

export const KOBOLDS = {
  swordsman: { visual: koboldSwordsmanVisual, weapon: "kobold-blade" },
  greatsword: { visual: koboldGreatswordVisual, weapon: "kobold-greatsword" },
} as const;
export type KoboldKind = keyof typeof KOBOLDS;

/** A swing of the Kobold's own weapon, as an enemy's opening (weapon.ts): a slash's attack, or the stab. */
export function koboldSwing(weaponId: "kobold-blade" | "kobold-greatsword", attack: AttackKind, way: Way): SwingData {
  const weapon = WEAPONS[weaponId] as MeleeWeapon, strike = way === "stab" ? "stab" : attack;
  const steps = wayStepsAfter(weapon, strike, windupTime(weapon, strike, "opening"), KOBOLD_STRENGTH);
  return {
    attack, way, dir: { x: 0, z: -1 }, step: 0, ...steps,
    damage: strikeDamage(weapon, strike, 1, { ...BASE_STATS, strength: KOBOLD_STRENGTH }), poiseDamage: weapon.strikes[strike].poiseDamage,
    whiffed: false, hand: "rightHand", move: null, charge: 0, danger: false,
  };
}

/** The close view settled on a foe `gapM` ahead: the player at z = -gapM facing +z, the foe at the origin. */
export function settledView(tuning: CameraTuning, gapM: number, seconds = 4): ArenaView {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_M, collider: 0 });
    return e;
  };
  const me = add({ x: 0, y: CENTER_M, z: -gapM });
  world.add(me, LocalPlayer, true);
  world.add(me, Player, playerDoing("none", 0));
  const lock = add({ x: 0, y: KOBOLD_CENTER_M, z: 0 });
  world.add(lock, Wielder, newWielder({ rightHand: "kobold-blade", leftHand: null, active: "rightHand" }, ARM_REACH_M));
  const view: ArenaView = { yaw: 0, pitch: tuning.lockPitchRad, fovRad: tuning.fovRad, eye: { x: 0, y: 0, z: 0 },
    at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(), actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
  const fight = { world, arena: { radius: 20 } } as unknown as Fight;
  const camera = arenaCamera(ctx, tuning);
  for (let i = 0; i < seconds * PER_SEC; i++) camera(fight, 1 / PER_SEC);
  return { ...view, eye: { ...view.eye }, at: { ...view.at } };
}

const SPOTS = ["head", "sword hand", "off hand", "hilt", "tip"] as const;
export type Spot = (typeof SPOTS)[number];

export interface WindupLook {
  /** Per spot, the share of the wind-up's frames it was behind the player's body below the head (or off screen). */
  covered: Record<Spot, number>;
  /** The share of frames both the hilt and the tip were behind the body below the head (or off screen). */
  bladeCovered: number;
  /** Per spot, the share of frames it was behind your head, counted as solid, and not already behind the body. */
  headCovered: Record<Spot, number>;
  /** How whole the game would draw your head here (selfFade.ts' goal; 1 whole). */
  headSeen: number;
  /** The blade's on-screen length (as a share of the frame's height) over the wind-up: its mean and from its middle on. */
  bladeShown: { mean: number; late: number; least: number };
  /** The share of the wind-up's frames by which the blade first shows at least `TELL_SHOWN` of the frame long. */
  tellAt: number;
}
/** A blade this long on screen (share of the frame's height) reads as a blade, not a point. */
export const TELL_SHOWN = 0.12;
/** With READFOE_WHO set: which of your meshes hid a spot, how many times (for finding what's in the way). */
export const whoHid = new Map<string, number>();
const ASPECT = 16 / 9;

/** Screen spot (x, y as shares of the half frame) and depth of `p` seen in `view`. */
function project(view: ArenaView, p: Vector3): { x: number; y: number; depth: number } {
  const eye = new Vector3(view.eye.x, view.eye.y, view.eye.z), fwd = new Vector3(view.at.x, view.at.y, view.at.z)
    .subtract(eye).normalize();
  const right = Vector3.Cross(Vector3.Up(), fwd).normalize(), up = Vector3.Cross(fwd, right);
  const d = p.subtract(eye), depth = Vector3.Dot(d, fwd), half = Math.tan(view.fovRad / 2);
  return { x: Vector3.Dot(d, right) / depth / (half * ASPECT), y: Vector3.Dot(d, up) / depth / half, depth };
}

/**
 * Plays the Kobold's swing in a scene with the player's body between it and the eye and samples its wind-up, start
 * to going live.
 */
export function watchWindup(
  kind: KoboldKind, swing: SwingData, view: ArenaView, gapM: number,
  trace?: (frame: number, spots: Record<Spot, Vector3>) => void, body: PersonMesh | null = null,
): WindupLook {
  const scene = new Scene(new NullEngine()), sky = { castShadows: (_m: AbstractMesh) => {} };
  const mine: AbstractMesh[] = [], head: AbstractMesh[] = [];
  const node = new TransformNode("me", scene);
  node.position.set(0, CENTER_M, -gapM);
  const build = personBuild(PLAYER_LOOK);
  const me = buildPerson({ scene, sky } as never, 2, node, build, wearOf({ back: "canvas-backpack" } as never), body);
  // On guard with a sword in the right hand, as you stand facing the foe.
  holdBlade({ scene, sky, bows: new Map() } as never, 2 as Entity, me.joints["grip.R"], "sword", 0);
  const p = personPose(playerDoing("none", 1), { swing: null }, MOTIONS.melee, {
    build, side: 1, alive: true, dodge: { x: 0, z: 1 }, stagger: { left: 0, of: 0 }, deadTime: 0, time: 0,
    walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, alpha: 1, guard: "one", twoHanded: false,
    guardShiftTime: 0.1, reaction: null,
  } as never);
  for (const name of POSED_JOINTS) me.joints[name].rotation.set(p.joints[name].x, p.joints[name].y, p.joints[name].z);
  me.joints.root.position.y = p.rootY;
  const holding = new Quaternion(), offHolding = Quaternion.Identity();
  holdingOf(p.blade, p.edge, holding);
  reachArms(me.joints, build.look.body, 1, new Vector3(p.hand.x, p.hand.y, p.hand.z), holding,
    { hand: new Vector3(p.offHand.x, p.offHand.y, p.offHand.z), holding: offHolding, held: null }, WEAPON_LOOKS.sword, 0);
  // Your own blade is a few centimetres wide: crossing one sampled point it hides nothing of a wind-up. Your body only,
  // the head apart.
  head.push(...headMeshes(me.meshes, me.joints));
  mine.push(...me.meshes.filter((m) => !head.includes(m)).map((m) => m.skeleton ? posedCopy(m) : m));
  const ball = headBall(head)!;
  const headSeen = headSeenGoal(view.eye, ball.at, ball.radiusM,
    { at: { x: 0, y: 0, z: 0 }, heightM: KOBOLD_HEIGHT_M, radiusM: KOBOLD_CENTER_M });
  for (const m of [...mine, ...head]) m.isPickable = true;
  const world = new World(), e = world.spawn(), { visual, weapon } = KOBOLDS[kind];
  world.add(e, Body, { pos: { x: 0, y: KOBOLD_CENTER_M, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: KOBOLD_CENTER_M,
    collider: 0 });
  world.add(e, Health, { hp: 30, max: 30, invuln: 0, hitstun: 0, flash: 0, regenDelay: 0, floor: 0,
    wear: 0, wearDelay: 0, guardBroken: 0, replyHold: 0, grind: 0 });
  world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
  world.add(e, FighterStats, { ...BASE_STATS, strength: KOBOLD_STRENGTH });
  const enemy = world.add(e, Enemy, { def: { radius: 0.5 }, state: "approach", stateTime: 0, duration: 0, yaw: Math.PI } as
    unknown as EnemyData);
  const wielder = world.add(e, Wielder, newWielder({ rightHand: weapon, leftHand: null, active: "rightHand", oneHanded: true },
    ARM_REACH_M));
  const ctx = {
    scene, sky, nodes: new Map(), impacts: new Map(), hitStops: new Map(), skills: { fx: { watch() {}, contact() {} } },
    materials: { slashFx: new StandardMaterial("slash", scene) }, battle: { blend: new Blend(), corrections: [] },
  } as unknown as ArenaScene;
  const drawn = visual.spawn(ctx, world, e), m = drawn.drawing;
  const theirs = scene.meshes.filter((mesh) => !mine.includes(mesh) && !head.includes(mesh));
  for (const mesh of theirs) mesh.isPickable = true;
  const look = WEAPON_LOOKS[weapon];
  for (let i = 0; i < 0.5 * PER_SEC; i++) visual.frame(drawn, world, e, 1 / PER_SEC);
  const hidden: Record<Spot, number> = { head: 0, "sword hand": 0, "off hand": 0, hilt: 0, tip: 0 };
  const behindHead: Record<Spot, number> = { head: 0, "sword hand": 0, "off hand": 0, hilt: 0, tip: 0 };
  let frames = 0, both = 0, shownSum = 0, lateSum = 0, lateFrames = 0, least = Infinity, tellFrame = -1;
  const eye = new Vector3(view.eye.x, view.eye.y, view.eye.z);
  const blocked = (p: Vector3, by: AbstractMesh[]): boolean => {
    const s = project(view, p);
    if (s.depth <= 0 || Math.abs(s.x) > 1 || Math.abs(s.y) > 1) return true;
    const to = p.subtract(eye), far = to.length();
    const hit = scene.pickWithRay(new Ray(eye, to.normalize(), far - 0.02), (mesh) => by.includes(mesh));
    if (hit?.hit && process.env.READFOE_WHO) whoHid.set(hit.pickedMesh!.name, (whoHid.get(hit.pickedMesh!.name) ?? 0) + 1);
    return !!hit?.hit;
  };
  const total = swing.liveAt * FIXED_DT * PER_SEC;
  for (let i = 0; i < total; i++) {
    swing.step = Math.floor(i / PER_SEC / FIXED_DT);
    wielder.swing = swing;
    Object.assign(enemy, { state: "weaponWindup", stateTime: i / PER_SEC, duration: swing.liveAt * FIXED_DT });
    visual.frame(drawn, world, e, 1 / PER_SEC);
    for (const mesh of scene.meshes) mesh.computeWorldMatrix(true);
    const hand = m.swordArm.hand.getWorldMatrix(), along = (y: number) => Vector3.TransformCoordinates(new Vector3(0, y, 0), hand);
    const spots: Record<Spot, Vector3> = {
      head: m.head.getAbsolutePosition().clone(), "sword hand": m.swordArm.hand.getAbsolutePosition().clone(),
      "off hand": m.offArm.hand.getAbsolutePosition().clone(), hilt: along(BLADE_FROM_M),
      tip: along(BLADE_FROM_M + look!.blade.lengthM),
    };
    trace?.(i, spots);
    frames++;
    for (const spot of SPOTS) {
      if (blocked(spots[spot], mine)) hidden[spot]++;
      else if (head.length > 0 && blocked(spots[spot], head)) behindHead[spot]++;
    }
    if (blocked(spots.hilt, mine) && blocked(spots.tip, mine)) both++;
    // Reaching past the lens, a blade fills the frame: as long as can be shown.
    const a = project(view, spots.hilt), b = project(view, spots.tip);
    const shown = a.depth < 0.1 || b.depth < 0.1 ? 2 : Math.min(2, Math.hypot((a.x - b.x) * ASPECT, a.y - b.y) / 2);
    shownSum += shown;
    least = Math.min(least, shown);
    if (i >= total / 2) {
      lateSum += shown;
      lateFrames++;
    }
    if (tellFrame < 0 && shown >= TELL_SHOWN) tellFrame = i;
  }
  scene.dispose();
  const covered = Object.fromEntries(SPOTS.map((s) => [s, hidden[s] / frames])) as Record<Spot, number>;
  const headCovered = Object.fromEntries(SPOTS.map((s) => [s, behindHead[s] / frames])) as Record<Spot, number>;
  return {
    covered, bladeCovered: both / frames, headCovered, headSeen,
    bladeShown: { mean: shownSum / frames, late: lateSum / Math.max(1, lateFrames), least },
    tellAt: tellFrame < 0 ? 1 : tellFrame / frames,
  };
}
