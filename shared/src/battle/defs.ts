/**
 * Shapes of the server's battle content (server/src/core/enemies), sent with each encounter. An enemy is a body
 * plus optional attacks, each with its own component and system. Units: seconds, meters, m/s, rad/s.
 */
import type { Hand } from "../items/gear.js";
import type { ItemId } from "../items/items.js";
import type { Modifier, Segment, SkillElement } from "../skills/skill.js";
import type { GiantDef } from "./giant.js";
import type { Stats } from "./stats.js";
import type { Hands } from "../weapons/weapons.js";
import type { SwingDir } from "../weapons/hybrid.js";

/** Damage is at strength 10. */
export interface AttackDef {
  range: number;
  /** Minimum cos(angle) to the target: the width of the hit arc. */
  minDot: number;
  windup: number;
  recover: number;
  damage: number;
  /** m/s: pushes a guard that blocks it (a hit that lands does damage only). */
  knockback: number;
  /** After recovering. */
  cooldown: number;
  /** From the fight's start to the first use. */
  firstDelay: number;
  /**
   * A cut can meet it (fight/weapons/meet.ts): "front" for one straight at you, met by any well-timed cut; a way for a
   * swipe from one side, met from that side as a swing of that way would be parried. Unset: never met, only blocked or
   * dodged (rushes, slams and danger moves).
   */
  meet?: MeetFrom;
}

/** How a monster's attack is met: "front" straight at you, or the way it sweeps across (as a swing's). */
export type MeetFrom = "front" | SwingDir;

/** A short-range lunge with a sweeping hit. */
export interface LungeDef extends AttackDef {
  /** Starts within this center distance. */
  triggerDist: number;
  /** How long the hit is live. */
  active: number;
  speed: number;
  /** Its answer to a string of swings (behaviors/wary.ts): it bristles. None: it never does. */
  bristle?: WaryDef;
}

/**
 * A beast reading a string of swings, as a player reads a masher (behaviors/wary.ts): its target's swings in a row, each
 * begun within `gapTime` of the last one's end while near. From the `after`th, each further one may make it wary, by
 * `chance`; what it does then is its attack's own, and it acts on it only `reactTime` after: never an instant answer.
 */
export interface WaryDef {
  after: number;
  gapTime: number;
  /** Wary, it calms only after a pause this long (or at once, at a defence). */
  calmTime: number;
  chance: number;
  reactTime: number;
}

/**
 * A danger move (fight/weapons/danger.ts), any attack's (a swing, a rush, a pounce, a stomp): no block, perfect block
 * or parry stops it, only a dodge or being out of reach. A big wind-up (its own pose and sound) and a big opening on a
 * miss. A boss's has a smaller `missOpenTime` and a bigger `damageFactor`, its wind-up as big.
 */
export interface DangerMove {
  /** Times the attack's own damage. */
  damageFactor: number;
  /** A miss leaves its user open this much longer than the attack's own miss. */
  missOpenTime: number;
}

/**
 * A swing's danger move: a heavy held drawn back (charged) for `chargeTime`; once charged it can't be feinted, and it
 * goes off by itself after `holdTime` more (an enemy's at once: no delayed release).
 */
export interface ChargedSwing extends DangerMove {
  chargeTime: number;
  holdTime: number;
  poiseFactor: number;
}

/**
 * When an enemy uses its danger move: at a chance it gets (a chain's or a rush's start), this share of them, no sooner
 * than `cooldown` after its last (and `firstDelay` into the fight); never while another foe's is under way, never at a
 * target who is staggered.
 */
export interface DangerUse {
  chance: number;
  cooldown: number;
  firstDelay: number;
}

/** A weapon enemy's danger move: a charged heavy along its own `way`. */
export interface WeaponDangerDef extends ChargedSwing, DangerUse { way: "tb" | "bt" | "lr" | "rl" }

/** A beast's attack done as a danger move (a rush, a slam), with a longer `windup` of its own. */
export interface WindupDangerDef extends DangerMove, DangerUse { windup: number }

/** A long straight rush. Slamming into the arena wall stuns the attacker: the punish window. */
export interface ChargeDef extends AttackDef {
  minDist: number;
  maxDist: number;
  /** Stops tracking the target this long before the charge starts: the dodge cue. */
  lockAt: number;
  speed: number;
  /** Gives up after this long without hitting anything. */
  maxChargeTime: number;
  /** Stunned this long after slamming into the wall. */
  stunTime: number;
  danger?: WindupDangerDef;
}

/** `cooldown` (counted once it's back to circling) and `firstDelay` each get up to `cooldownSpread` more, seeded. */
export interface PounceDef extends AttackDef {
  circleM: number;
  circleSpeed: number;
  cooldownSpread: number;
  leapFromM: number;
  /** Stops tracking the target this long before the leap: the dodge cue. */
  lockAt: number;
  speed: number;
  /** How long the leap, and its bite, last. */
  active: number;
  /** `recover` if the bite met someone (taken or blocked), this if it met nobody. */
  missRecover: number;
  hopSpeed: number;
  hopTime: number;
  /** Its answer to a string of swings (behaviors/wary.ts): it springs back out of them. None: it never does. */
  wary?: WaryDef;
}

export interface SlamDef extends AttackDef {
  /** Starts a slam within this center distance, facing the target. */
  triggerDist: number;
  /** Stops turning toward the target this long before the slam lands: the dodge cue. */
  lockAt: number;
  active: number;
  sweep: SweepDef;
  danger?: WindupDangerDef;
}

/** Starts when the target is within `range` and further off its facing than `belowDot` (a cosine). */
export interface SweepDef extends Omit<AttackDef, "cooldown" | "firstDelay"> {
  belowDot: number;
  active: number;
}

export interface WeaponAttackDef {
  /** Starts a chain within this center distance, facing the target. */
  triggerDist: number;
  minChain: number;
  maxChain: number;
  heavyShare: number;
  heavyFeintShare: number;
  /** Before another chain (after recovering), and before its first. */
  cooldown: number;
  firstDelay: number;
  blockReactTime: number;
  perfectBlockChance: number;
  parryChance: number;
  /**
   * Its answer to heavies thrown one after another: from the second in a row (a light or a stab starts over), a parry
   * met in time by `firstChance`, from the third by `againChance`, decided once per heavy as soon as it's free and the
   * parry can still be timed (never under the wind-up floor). None: heavies are parried by `parryChance` only.
   */
  heavyParry?: { firstChance: number; againChance: number };
  /** Reading a string of swings (behaviors/read.ts); none: it never does. */
  read?: ReadDef;
  danger?: WeaponDangerDef;
  /** Running down a target who backs off (behaviors/burst.ts); none: it never does. */
  burst?: ChaseBurstDef;
  /** Rallying (weapons/rally.ts); none: it ripostes after a parry instead, and meets a rally's swings as any other. */
  rally?: RallyDef;
}

/** A chase burst starts when the target is `minM` to `maxM` away (center to center), backing off at `awaySpeed`+. */
export interface ChaseBurstDef {
  minM: number;
  maxM: number;
  awaySpeed: number;
}

/**
 * How it rallies. After parrying it flows into its own swing `beatTime` later: a stab with `stabChance`, a heavy it
 * fakes into a quick light from another side with `feintChance`, else a light. Worn recently, it meets its target's
 * swings with a parry by `parryChance`, which goes the wrong way by `misreadChance`; else with a held guard.
 */
export interface RallyDef {
  beatTime: number;
  stabChance: number;
  feintChance: number;
  parryChance: number;
  misreadChance: number;
}

/**
 * Reading a target's string of swings, as a player reads a spammer (behaviors/read.ts): swings in a row, each started
 * within `gapTime` of the last one's end while in reach. Once a string has `after` swings and has gone on `minTime`,
 * it reads it with `chance` (once a string): it holds its guard instead of starting chains, perfect-blocks each
 * further swing it has watched for `reactTime`, and counters in the string's first gap.
 */
export interface ReadDef {
  after: number;
  /** And only once the string has gone on this long since its first swing started. */
  minTime: number;
  gapTime: number;
  chance: number;
  reactTime: number;
}

/**
 * Reading a player's Bolt wind-up aimed at it and stepping out of its line: `leadTime` before the Bolt leaves, but
 * never sooner than `reactTime` into the wind-up, and only when not busy. `chance` per cast, from the fight's seed.
 */
export interface SidestepDef {
  chance: number;
  reactTime: number;
  leadTime: number;
  speed: number;
  stepTime: number;
  /**
   * Now and then it steps out of a charged heavy (a danger blow) aimed at it: `chance` of a charged heavy, once its
   * charge has been held `reactTime` seconds (fight/behaviors/evade.ts). Never sooner: never an instant answer.
   */
  danger?: { chance: number; reactTime: number };
}

export interface SkillAttackDef {
  skill: Segment;
  extras: { modifier: Modifier; chance: number }[];
  quickCastM: number;
  rangeM: number;
  wordTime: number;
  // Counted from when its last cast's effects are gone.
  cooldown: number;
  firstDelay: number;
}

export interface EnemyAttacks {
  lunge?: LungeDef;
  charge?: ChargeDef;
  pounce?: PounceDef;
  slam?: SlamDef;
  weapon?: WeaponAttackDef;
  skill?: SkillAttackDef;
  /** A giant's parts and moves (giant.ts). */
  giant?: GiantDef;
}

export const ENEMY_IDS = [
  "wild-boar", "kobold-swordsman", "kobold-greatsword", "kobold-shieldbearer", "goblin-warlock", "training-dummy",
  "bram", "grey-wolf", "bog-lurker", "chicken", "quarry-warden", "old-tusker", "cairn-wolf", "pale-lurker",
] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];

export interface EnemyDef {
  id: EnemyId;
  name: string;
  maxHp: number;
  stats: Stats;
  /** Its body is a ball this big. It shoves players aside however heavy it is; players never push it. */
  radius: number;
  /** How tall it stands, for what flies at it (an arrow); the ball's height if not given. */
  heightM?: number;
  /** At agility 10. */
  walkSpeed: number;
  turnRate: number;
  knockbackFactor?: number;
  /** Breaks after enough hits in quick succession: a stagger. */
  poise: number;
  poiseRegen: number;
  staggerTime: number;
  attacks: EnemyAttacks;
  wielder?: { hands: Partial<Record<Hand, ItemId>> & Pick<Hands, "oneHanded">; armReachM: number };
  sidestep?: SidestepDef;
  keepAway?: { nearM: number; farM: number };
  resist?: Partial<Record<SkillElement, number>>;
  /** Takes no damage, and falls once it's been struck with every kind of strike. */
  dummy?: boolean;
  /** Core steps it has grown by, as a player's core grows. */
  steps?: number;
}
