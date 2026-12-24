import {
  Health, isWeapon, itemDef, Player, Skilled, weaponHandIn, weaponIn, WEAPONS, Wielder, wrapAngle, type Entity, type Vec2, type Vec3, type WielderData, type World,
} from "@infinite-tower/shared";

/**
 * Where a beaten person lies, for the death view (deathFraming.ts): not round the spot they stood on, but face down
 * across it, the head well ahead and to one side, the sword flung out in front (visuals/battle/person/defeat.ts draws it;
 * fallenBody.test.ts holds the two together). From the feet's old spot and the way they faced.
 */
export interface Lying {
  /** The floor where they stood, and the way they faced (radians, as atan2(x, z)). */
  at: Vec3; yaw: number;
  /** 1: the main weapon lies to the right; -1: to the left, everything mirrored. */
  side: 1 | -1;
  /** What each hand holds, how long (m); 0 for no blade. */
  bladeM: number; offBladeM: number;
}

/** A part to see: where on the ground, and how much its being hidden matters. */
export interface LyingSpot { at: Vec3; weight: number }

/** Parts as they lie, right and ahead of the old spot (m), for a sword in the right hand; the head tells most. */
const PARTS = {
  head: [-0.61, 0.6, 2], chest: [-0.45, 0.3, 1], hips: [-0.28, 0, 1], foot: [0.13, -0.34, 0.5], offFoot: [-0.32, -0.6, 0.5],
  hand: [-0.13, 0.22, 0.5], offHand: [-0.6, -0.15, 0.5],
} as const;
/** The way each blade points from its hand, on the ground. */
const BLADE_WAY = [0.11, 0.99] as const, OFF_WAY = [-0.99, 0.09] as const;
const BLADE_WEIGHT = 0.5;
/** Seen this high off the floor. */
const UP_M = 0.2;

const onGround = ({ at, yaw, side }: Lying, right: number, ahead: number, upM = 0): Vec3 => {
  const c = Math.cos(yaw), s = Math.sin(yaw), r = side * right;
  return { x: at.x + r * c + ahead * s, y: at.y + upM, z: at.z - r * s + ahead * c };
};

/** The middle of the body as it lies (not the blade), on the floor: what the view goes round. */
export const lyingMiddle = (l: Lying): Vec3 => onGround(l, -0.28, 0.05);

/** The parts of the whole fallen fighter that ought to be seen: head to feet, both hands and what they hold. */
export function lyingSpots(l: Lying): LyingSpot[] {
  const spots = Object.values(PARTS).map(([right, ahead, weight]) => ({ at: onGround(l, right, ahead, UP_M), weight }));
  for (const [from, way, longM] of [[PARTS.hand, BLADE_WAY, l.bladeM], [PARTS.offHand, OFF_WAY, l.offBladeM]] as const) {
    if (longM <= 0) continue;
    for (const share of [0.55, 1]) {
      spots.push({ at: onGround(l, from[0] + way[0] * longM * share, from[1] + way[1] * longM * share, UP_M), weight: BLADE_WEIGHT });
    }
  }
  return spots;
}

/** How nearly a look going `way` (radians) runs along the body, head to feet: 1 straight along it, 0 side on. */
export function alongBody(l: Lying, way: number): number {
  const head = onGround(l, PARTS.head[0], PARTS.head[1]), feet = onGround(l, -0.1, -0.47);
  return Math.abs(Math.cos(wrapAngle(way - Math.atan2(head.x - feet.x, head.z - feet.z))));
}

type Hands = WielderData["hands"];
const lengthIn = (item: Hands["rightHand"]): number => (isWeapon(item) ? WEAPONS[item].length : 0);
const shieldIn = (item: Hands["rightHand"]): boolean => item !== null && itemDef(item).shield !== undefined;

/** The side its weapon falls to: its hand's, a bow's the left; with none, away from the shield. */
function sideOf(hands: Hands): 1 | -1 {
  const hand = weaponHandIn(hands);
  if (hand) return hand === "leftHand" || weaponIn(hands)!.class === "bow" ? -1 : 1;
  return shieldIn(hands.rightHand) && !shieldIn(hands.leftHand) ? -1 : 1;
}

const fellFacing = new WeakMap<World, Map<Entity, Vec2>>();

/**
 * The way a fighter is drawn facing (person/animation.ts): its swing's, its run's or its aim's. Beaten, the way it faced
 * as it fell: its aim goes on after the foe, and the body on the ground would spin round with it.
 */
export function facingOf(world: World, e: Entity): Vec2 {
  const player = world.get(e, Player), health = world.get(e, Health), at = fellFacing.get(world);
  const now = world.get(e, Wielder)?.swing?.dir ?? (player?.action === "run" ? player.actionDir : world.get(e, Skilled)?.aim) ?? { x: 0, z: 1 };
  if (!health || health.hp > health.floor) {
    at?.delete(e);
    return now;
  }
  const fell = at?.get(e);
  if (fell) return fell;
  const kept = { x: now.x, z: now.z };
  if (at) at.set(e, kept);
  else fellFacing.set(world, new Map([[e, kept]]));
  return kept;
}

/** `me` as they lie, their feet's old spot on the floor at `at`. */
export function lyingOf(world: World, me: Entity, at: Vec3): Lying {
  const wielder = world.get(me, Wielder), { x, z } = facingOf(world, me);
  const lying = { at, yaw: Math.atan2(x, z) };
  if (!wielder) return { ...lying, side: 1, bladeM: 0, offBladeM: 0 };
  const { hands } = wielder, main = weaponHandIn(hands) ?? "rightHand";
  return {
    ...lying, side: sideOf(hands), bladeM: lengthIn(hands[main]),
    offBladeM: lengthIn(main === "rightHand" ? hands.leftHand : hands.rightHand),
  };
}
