/**
 * What each kind of contact looks like, as data: told apart at a glance by shape first, colour second.
 * Hits are hot slash marks; a block a dull thud of dust; a perfect block a gold starburst and ring; a parry a cold
 * blue-white double ring; blade on blade white sparks; a guard break flying red shards; a poise break an amber ground
 * ring; a kill a big white-gold flash. Nothing here lasts long enough to sit over the next wind-up.
 */
export type Rgb = readonly [number, number, number];

/**
 * A card's shape (cards.ts draws them): a four-point star, a thin ring, a streak, a triangle shard, a soft dot, a
 * lumpy dust puff (lit on top, shaded under, breaking up as it fades).
 */
export type CardShape = "star" | "ring" | "streak" | "shard" | "dot" | "puff";

export interface CardBurst {
  shape: CardShape;
  colour: Rgb;
  /** Size (m) from birth to death. */
  fromM: number;
  toM: number;
  lifeS: number;
  /** How many; spread around the contact (shards and dots fly, the rest stay put). */
  count: number;
  /** Lies flat on the floor (a ring underfoot) instead of facing the camera. */
  flat?: boolean;
  /** Drawn over what's behind (dust) rather than adding light. */
  matte?: boolean;
  /** Streaks: how long they are, as a share of their size, along the cut. */
  stretch?: number;
  /** Flying ones: speed (m/s) and gravity (m/s², down negative). */
  speedMps?: number;
  gravityMps2?: number;
}

export interface SparkBurst { count: number; colour: Rgb; speedMps: number; spreadRad: number; lifeS: number }

/**
 * `holdMs`: how long the swing that made it is held where it met (hit-stop, drawing only; the fight runs on): the
 * heavier the contact, the longer.
 */
export interface ContactLook { cards: CardBurst[]; sparks: SparkBurst | null; punchRad: number; holdMs: number }

export type ContactKind =
  | "hit" | "heavyHit" | "stabHit" | "dangerHit" | "hurt" | "block" | "perfect" | "parry" | "clash" | "guardBreak" | "poiseBreak" | "kill"
  | "meet" | "deflect";

// Colours above 1 bloom.
const HOT: Rgb = [2.2, 1.35, 0.7];
const BLOOD_RED: Rgb = [1.9, 0.35, 0.22];
const DULL: Rgb = [0.62, 0.55, 0.46];
const GOLD: Rgb = [2.4, 1.85, 0.6];
const ICE: Rgb = [0.9, 1.7, 2.6];
const WHITE: Rgb = [2.2, 2.2, 2.2];
const BREAK_RED: Rgb = [2.4, 0.3, 0.18];
const AMBER: Rgb = [2.2, 1.1, 0.15];
const KILL: Rgb = [2.6, 2.3, 1.7];
const BONE: Rgb = [1.9, 1.7, 1.25];
const HIDE: Rgb = [0.5, 0.42, 0.33];
const IRON: Rgb = [0.82, 0.8, 0.76];

export const CONTACT_LOOKS: Record<ContactKind, ContactLook> = {
  // A cut knocking a claw, tooth or snout aside (meet.ts): a warm crack, chips of bone and a puff of hide and dust,
  // never steel's sparks.
  meet: {
    cards: [
      { shape: "star", colour: BONE, fromM: 0.55, toM: 0.2, lifeS: 0.1, count: 1 },
      { shape: "shard", colour: BONE, fromM: 0.1, toM: 0.05, lifeS: 0.4, count: 6, speedMps: 3.2, gravityMps2: -9 },
      { shape: "puff", colour: HIDE, fromM: 0.16, toM: 0.38, lifeS: 0.45, count: 5, matte: true, speedMps: 1.2, gravityMps2: 0.5 },
    ],
    sparks: null,
    punchRad: 0.009,
    holdMs: 55,
  },
  // A mashed cut beaten aside by a beast's attack (meet.ts): a dull glance off the blade, a couple of grey flecks and a
  // small one-sided spray, nothing that blooms or rings, so it reads as "that cut was wasted" and never as a read.
  // The grey glance streak is what still shows past the beast's own hit landing in the same moment.
  deflect: {
    cards: [
      { shape: "streak", colour: IRON, fromM: 0.3, toM: 0.4, lifeS: 0.1, count: 1, stretch: 4 },
      { shape: "dot", colour: IRON, fromM: 0.09, toM: 0.03, lifeS: 0.22, count: 5, speedMps: 2.4, gravityMps2: -9 },
    ],
    sparks: { count: 5, colour: IRON, speedMps: 2.4, spreadRad: 0.5, lifeS: 0.12 },
    punchRad: 0.001,
    holdMs: 0,
  },
  hit: {
    cards: [
      { shape: "star", colour: HOT, fromM: 0.62, toM: 0.22, lifeS: 0.09, count: 1 },
      { shape: "streak", colour: BLOOD_RED, fromM: 0.55, toM: 0.72, lifeS: 0.16, count: 1, stretch: 7 },
    ],
    sparks: { count: 12, colour: HOT, speedMps: 5, spreadRad: 0.5, lifeS: 0.22 },
    punchRad: 0.005,
    holdMs: 45,
  },
  heavyHit: {
    cards: [
      { shape: "star", colour: HOT, fromM: 1, toM: 0.35, lifeS: 0.12, count: 1 },
      { shape: "streak", colour: BLOOD_RED, fromM: 0.75, toM: 1, lifeS: 0.2, count: 1, stretch: 6 },
      { shape: "dot", colour: HOT, fromM: 0.09, toM: 0.02, lifeS: 0.35, count: 6, speedMps: 3, gravityMps2: -7 },
    ],
    sparks: { count: 24, colour: HOT, speedMps: 6.5, spreadRad: 0.6, lifeS: 0.28 },
    punchRad: 0.01,
    holdMs: 90,
  },
  stabHit: {
    cards: [
      { shape: "star", colour: HOT, fromM: 0.4, toM: 0.15, lifeS: 0.08, count: 1 },
      { shape: "streak", colour: BLOOD_RED, fromM: 0.25, toM: 0.35, lifeS: 0.14, count: 1, stretch: 3 },
    ],
    sparks: { count: 9, colour: HOT, speedMps: 5.5, spreadRad: 0.3, lifeS: 0.2 },
    punchRad: 0.005,
    holdMs: 40,
  },
  // A danger move landing: the heavy's hot cut, bigger, and a shock ring along the floor.
  dangerHit: {
    cards: [
      { shape: "star", colour: HOT, fromM: 1.1, toM: 0.4, lifeS: 0.14, count: 1 },
      { shape: "streak", colour: BLOOD_RED, fromM: 0.7, toM: 0.95, lifeS: 0.22, count: 1, stretch: 6 },
      { shape: "ring", colour: HOT, fromM: 0.3, toM: 1.7, lifeS: 0.32, count: 1, flat: true },
      { shape: "dot", colour: HOT, fromM: 0.1, toM: 0.02, lifeS: 0.4, count: 8, speedMps: 3.5, gravityMps2: -7 },
    ],
    sparks: { count: 30, colour: HOT, speedMps: 7, spreadRad: 0.8, lifeS: 0.3 },
    punchRad: 0.013,
    holdMs: 120,
  },
  // A hit on you: a short, small cut that's gone at once, never a bar across the view.
  hurt: {
    cards: [
      { shape: "star", colour: HOT, fromM: 0.07, toM: 0.03, lifeS: 0.07, count: 1 },
      { shape: "streak", colour: BLOOD_RED, fromM: 0.09, toM: 0.12, lifeS: 0.12, count: 1, stretch: 5 },
    ],
    sparks: { count: 6, colour: HOT, speedMps: 2.5, spreadRad: 0.5, lifeS: 0.14 },
    punchRad: 0.005,
    holdMs: 45,
  },
  block: {
    cards: [
      { shape: "puff", colour: DULL, fromM: 0.12, toM: 0.26, lifeS: 0.4, count: 4, matte: true, speedMps: 0.9, gravityMps2: 0.6 },
    ],
    sparks: { count: 8, colour: [1.4, 0.75, 0.3], speedMps: 3.5, spreadRad: 0.9, lifeS: 0.16 },
    punchRad: 0.003,
    holdMs: 40,
  },
  perfect: {
    cards: [
      { shape: "star", colour: GOLD, fromM: 0.3, toM: 0.6, lifeS: 0.13, count: 1 },
      { shape: "ring", colour: GOLD, fromM: 0.15, toM: 0.42, lifeS: 0.18, count: 1 },
    ],
    sparks: { count: 32, colour: GOLD, speedMps: 4.5, spreadRad: 1.4, lifeS: 0.32 },
    punchRad: 0.008,
    holdMs: 75,
  },
  parry: {
    cards: [
      { shape: "star", colour: ICE, fromM: 0.25, toM: 0.5, lifeS: 0.12, count: 1 },
      { shape: "ring", colour: ICE, fromM: 0.12, toM: 0.4, lifeS: 0.17, count: 1 },
      { shape: "ring", colour: WHITE, fromM: 0.08, toM: 0.26, lifeS: 0.2, count: 1 },
    ],
    sparks: { count: 26, colour: ICE, speedMps: 5, spreadRad: 1.2, lifeS: 0.28 },
    punchRad: 0.008,
    holdMs: 80,
  },
  clash: {
    cards: [{ shape: "star", colour: WHITE, fromM: 0.35, toM: 0.15, lifeS: 0.07, count: 1 }],
    sparks: { count: 18, colour: [2.2, 2, 1.5], speedMps: 5, spreadRad: 1.6, lifeS: 0.2 },
    punchRad: 0.004,
    holdMs: 45,
  },
  guardBreak: {
    cards: [
      { shape: "star", colour: BREAK_RED, fromM: 0.6, toM: 0.95, lifeS: 0.14, count: 1 },
      { shape: "shard", colour: BREAK_RED, fromM: 0.28, toM: 0.14, lifeS: 0.5, count: 10, speedMps: 3.6, gravityMps2: -8 },
    ],
    sparks: { count: 16, colour: BREAK_RED, speedMps: 4, spreadRad: 1.5, lifeS: 0.3 },
    punchRad: 0.012,
    holdMs: 110,
  },
  poiseBreak: {
    cards: [
      { shape: "ring", colour: AMBER, fromM: 0.3, toM: 1.5, lifeS: 0.4, count: 1, flat: true },
      { shape: "star", colour: AMBER, fromM: 0.3, toM: 0.8, lifeS: 0.14, count: 1 },
    ],
    sparks: null,
    punchRad: 0.006,
    holdMs: 60,
  },
  kill: {
    cards: [
      { shape: "star", colour: KILL, fromM: 0.5, toM: 1.3, lifeS: 0.2, count: 1 },
      { shape: "ring", colour: KILL, fromM: 0.3, toM: 2, lifeS: 0.4, count: 1, flat: true },
    ],
    sparks: { count: 30, colour: KILL, speedMps: 5, spreadRad: 1.6, lifeS: 0.4 },
    punchRad: 0.014,
    holdMs: 140,
  },
};

/** A swing's hit, by how it was swung: a heavy hits harder to look at, a stab is a point, not a cut. */
export const hitKind = (attack: string | null, way: string | null): ContactKind =>
  way === "stab" ? "stabHit" : attack === "heavy" ? "heavyHit" : "hit";

/** The camera's punch (rad) for a contact, scaled by the budget's shake share. */
export const punchOf = (kind: ContactKind, shakeShare: number): number => CONTACT_LOOKS[kind].punchRad * shakeShare;

/** The longest anything in a look lives (s). */
export const lookLifeS = (look: ContactLook): number =>
  Math.max(look.sparks?.lifeS ?? 0, ...look.cards.map((c) => c.lifeS));
