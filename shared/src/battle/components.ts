/** A Fight's state, as plain data. The physics world holds the colliders, by handle. */
import { defineComponent, type Entity } from "../core/ecs.js";
import type { Vec2, Vec3 } from "../core/math.js";
import type {
  ChargeDef, ChargedSwing, EnemyDef, LungeDef, MeetFrom, PounceDef, SidestepDef, SkillAttackDef, SlamDef, WeaponAttackDef,
} from "./defs.js";
import type { SwingDir, Strike, Way } from "../weapons/hybrid.js";
import { DEFAULT_PACE, type PaceName } from "../weapons/pace.js";
import type { AttackKind, Damage, Hands, WeaponId } from "../weapons/weapons.js";
import type { Burden } from "../items/burden.js";
import type { Carried, Hand } from "../items/gear.js";
import type { Using } from "../items/using.js";
import type { Reaction } from "../skills/effects.js";
import type { StatusOn } from "./statuses.js";
import type { Skill, Skillbook, Word } from "../skills/skill.js";
import type { CoreState } from "../soul/core.js";
import type { SwingBurst } from "./fight/weapons/burst.js";
import type { PageWrite, PlayerInputData } from "./input.js";

/**
 * "stagger": recoiling from a perfect block, or with a block broken (in hitstun). "write": writing a page, from the chant or the bag.
 * "bag": the bag screen open. "use": using an item from the bag. "draw": drawing a bow, "loose": just after loosing.
 * "run": the dodge key held on after a dash.
 */
export type PlayerAction =
  | "none" | "attack" | "dodge" | "stagger" | "cast" | "chant" | "write" | "beam" | "bag" | "use" | "block" | "draw"
  | "loose" | "run";

export interface PlayerData {
  grounded: boolean;
  /** Seconds since last on the ground (coyote time). */
  airTime: number;
  /** The input the last step ran with: what's held now and wasn't then is a press (a different attack too). */
  last: PlayerInputData;
  /** The chant or the bag broken off (a stun, a dodge, a cast) while still held: it reopens only once let go. */
  brokenOff: boolean;
  /** Seconds left on a buffered (early) press of jump / attack / dodge / cast, and the attack or skill pressed. */
  jumpBuffer: number;
  attackBuffer: number;
  dodgeBuffer: number;
  castBuffer: number;
  dodgeCooldownSteps: number;
  perfectBlockLeft: number;
  sinceBlockPress: number;
  handSwitchQueued: boolean;
  queued: Strike | null;
  castQueued: Skill | null;
  writing: PageWrite | null;
  using: Using | null;
  book: Skillbook;
  action: PlayerAction;
  /** Seconds since the current action started. */
  actionTime: number;
  actionDir: Vec2;
  way: SwingDir | null;
  /** How weighed down the player came in (items/burden.ts): dodging costs more, or can't happen; walking slows. */
  burden: Burden;
  gear: Carried;
  /** Replaced, never changed in place. */
  core: CoreState;
  invulnerable: boolean;
  leftArena: boolean;
}
export const Player = defineComponent<PlayerData>("Player");

export interface SkilledData {
  chanting: boolean;
  /** A dodge keeps them; a stun while chanting, or the release, clears them. */
  words: Word[];
  casting: Skill | null;
  castTime: number;
  /** A first-segment Beam streams while `beaming`, and is held (and paid for) while `held`. */
  beaming: boolean;
  held: boolean;
  aim: Vec2;
  aimAt: Vec3;
  /** The lock-on: the aim goes at it while it's up, and a Follow homes onto it (else the nearest). */
  target: Entity | null;
  /** Its random numbers' seed (where its split Bolts start), kept in the fight so both sides roll the same. */
  rng: number;
}
export const Skilled = defineComponent<SkilledData>("Skilled");

export interface SwingData {
  attack: AttackKind;
  way: Way;
  dir: Vec2;
  step: number;
  driveAt: number;
  liveAt: number;
  liveUntil: number;
  endAt: number;
  damage: Damage;
  poiseDamage: number;
  whiffed: boolean;
  /**
   * Begun chained straight off another swing (the chain still on), not rested; unset: rested, or right after a meet.
   * Only a rested cut meets a monster's attack (weapons/meet.ts): mashing opens no window.
   */
  chained?: boolean;
  hand: Hand;
  /** A heavy's danger move, if it can be charged (fight/weapons/danger.ts); steps held drawn back; charged. */
  move: ChargedSwing | null;
  charge: number;
  danger: boolean;
  /** Started in a dash or a run (fight/weapons/burst.ts): its wind-up carries that speed. */
  burst?: SwingBurst;
}

export interface HandChain {
  combo: Way | null;
  momentum: number;
  /** Steps until this hand can swing again: a feint's recovery, or what's left of one the other hand cut short. */
  recoverSteps: number;
}

export interface WielderData {
  hands: Hands & { active: Hand };
  armReachM: number;
  swing: SwingData | null;
  /** Either hand's next swing chains on while it's above 0. */
  comboTime: number;
  chains: Record<Hand, HandChain>;
  /** The fight's sword pace (pace.ts), set from its setup: not saved with the fight's state. */
  pace: PaceName;
}
export const Wielder = defineComponent<WielderData>("Wielder");
const newChain = (): HandChain => ({ combo: null, momentum: 0, recoverSteps: 0 });
export const newWielder = (
  hands: WielderData["hands"], armReachM: number, pace: PaceName = DEFAULT_PACE,
): WielderData =>
  ({ hands, armReachM, swing: null, comboTime: 0, chains: { rightHand: newChain(), leftHand: newChain() }, pace });

export interface HealthData {
  hp: number;
  max: number;
  /** Seconds left of each, after being hit. */
  invuln: number;
  hitstun: number;
  flash: number;
  regenDelay: number;
  /** A spar's: hurt goes no lower, and at it the fighter yields. 0 elsewhere. */
  floor: number;
  /** A rally's (fight/weapons/wear.ts): a player's stamina locked out of the bar's top, and seconds before any wear fades. */
  wear: number;
  wearDelay: number;
  /** Seconds left of a broken guard: the first blow on it is a big one, and ends it. */
  guardBroken: number;
  /** Seconds after parrying before its reply may go live (fight/weapons/rally.ts): the parried gets its turn. */
  replyHold: number;
  /** Seconds left of two heavies' blades grinding, before both slide back (fight/weapons/rally.ts). */
  grind: number;
}
export const Health = defineComponent<HealthData>("Health");

export interface StatusData {
  on: StatusOn[];
  cooldown: Record<Reaction, number>;
}
export const Statuses = defineComponent<StatusData>("Statuses");

// "cloud": a lingering Nova; "wait": a Delay holding back the next segment.
export type SkillObjectKind = "bolt" | "beam" | "cloud" | "imbue" | "wait";

export interface SkillObjectData {
  kind: SkillObjectKind;
  caster: Entity;
  skill: Skill;
  segment: number;
  pos: Vec3;
  dir: Vec2;
  flownM: number;
  /** A Bolt's radius, a Beam's length (to what it stops in), a cloud's radius. */
  reachM: number;
  left: number;
  tickLeft: number;
  /** A Bolt's enemies still to pierce, an Imbue's hits. */
  hitsLeft: number;
  /** A Beam's time doesn't run while its caster holds the cast. */
  held: boolean;
  target: Entity | null;
  /** A homing split Bolt's aim beside its target (m), from its place across the circle it started in. */
  fanM: Vec2;
  /** A Bolt's height change per metre flown, until it has flown `climbUntilM`. */
  climbPerM: number;
  climbUntilM: number;
  ignore: Entity | null;
}
export const SkillObject = defineComponent<SkillObjectData>("SkillObject");

/** `left`: seconds still to fly, or to lie stuck. */
export interface ProjectileData {
  shooter: Entity;
  /** What loosed it: its kind's `projectile` says how it flies. */
  weapon: WeaponId;
  pos: Vec3;
  vel: Vec3;
  damage: Damage;
  left: number;
  stuck: boolean;
}
export const Projectile = defineComponent<ProjectileData>("Projectile");

export interface StaminaData { value: number; max: number; regenDelay: number }
export const Stamina = defineComponent<StaminaData>("Stamina");

/** Code moves a body by setting `vel`; the physics step moves the collider and writes back `pos` and `vel`. */
export interface BodyData {
  /** The collider's center (m). */
  pos: Vec3;
  vel: Vec3;
  /** From the feet up to `pos` (m). */
  centerHeight: number;
  collider: number;
}
export const Body = defineComponent<BodyData>("Body");

export type TeamId = "player" | "enemy";
/**
 * `radius`: hurt radius on the ground, `heightM` how tall from the feet. Different `side`s are foes: enemies -1,
 * players 0, or their seat in a duel.
 */
export interface FighterData { team: TeamId; side: number; radius: number; heightM: number }
export const Fighter = defineComponent<FighterData>("Fighter");

export interface ActiveHitData {
  dirX: number;
  dirZ: number;
  range: number;
  minDot: number;
  attack: AttackKind | null;
  way: Way | null;
  damage: Damage;
  knockback: number;
  poiseDamage: number;
  /** A danger move's: nothing but a dodge or reach stops it. */
  danger: boolean;
  /** A monster's attack a cut can meet, and how (defs.ts MeetFrom); null: never met. */
  meet: MeetFrom | null;
  alreadyHit: Set<Entity>;
}
export const ActiveHit = defineComponent<ActiveHitData>("ActiveHit");

/** Where the enemy's target is, refreshed each step before the behaviors run. */
interface EnemySense {
  dist: number;
  /** The yaw that would face the target. */
  toYaw: number;
  /** cos(angle between where the enemy faces and the target): 1 = looking right at it. */
  facingDot: number;
  targetAlive: boolean;
  target: Entity | null;
}

/** What the behaviors want this step; the motor turns it into velocity. */
interface EnemyMove {
  dirX: number;
  dirZ: number;
  speed: number;
  accel: number;
  /** Zero the velocity this step (the charge slamming into the wall). */
  halt: boolean;
  /**
   * Go no further than a foe's body ahead this step (a beast's rush and its skid, an agents' pick): it meets them, it
   * doesn't walk them back into the wall.
   */
  stopShort: boolean;
}

/** The states every enemy has, then each attack's own. Attacks only start from "approach". */
export type EnemyState =
  | "approach" | "stunned" | "staggered" | "dead"
  | "lungeWindup" | "lunge" | "lungeRecover"
  | "chargeWindup" | "charge" | "chargeRecover"
  | "pounceWindup" | "pounce" | "pounceRecover" | "pounceHop"
  | "slamWindup" | "slam" | "slamRecover" | "sweepWindup" | "sweep" | "sweepRecover"
  | "weaponWindup" | "weapon" | "weaponRecover"
  | "skillChant" | "skillCast"
  | "sidestep"
  | "giantWindup" | "giantStrike" | "giantRecover" | "giantDown";

/** Any arena enemy. Each attack component (below) has its own system; models animate from `state`. */
export interface EnemyData {
  def: EnemyDef;
  state: EnemyState;
  /** Seconds in the current state. */
  stateTime: number;
  duration: number;
  /** Facing (the yaw convention is in core/math.ts). */
  yaw: number;
  poise: number;
  /** Can't be staggered right now (mid-charge, say). Attack systems set it each step. */
  armored: boolean;
  sense: EnemySense;
  move: EnemyMove;
  /** Its random numbers' seed, kept in the fight (and its hash) so both sides roll the same. */
  rng: number;
  /** A dummy's: the strikes that have landed on it, replaced rather than changed (snapshots share it). */
  struck: Strike[];
}
export const Enemy = defineComponent<EnemyData>("Enemy");

export interface AttackState<D> {
  def: D;
  /** Seconds until usable again. */
  cooldown: number;
}
/** A beast watching its target's string of swings (behaviors/wary.ts). */
export interface WaryState {
  /** Its target's swings in a row so far, and the seconds since the last one ended (counted only while near). */
  seen: number;
  sinceSeen: number;
  /** Seconds since its target last swung, near or not. */
  quiet: number;
  /** Seconds since it turned wary of the string; -1: it isn't. */
  wary: number;
}
/** `danger`: this rush is its danger move; `dangerCooldown`: seconds until it may be again. */
export interface ChargeAttackData extends AttackState<ChargeDef> { dir: Vec2; danger: boolean; dangerCooldown: number }
/** `side`: which way round it circles, 1 or -1. `dir`: the leap's or the hop's line. Wary: of a string (pounce.ts). */
export interface PounceAttackData extends AttackState<PounceDef>, WaryState { side: number; dir: Vec2 }

export interface WeaponAttackData extends AttackState<WeaponAttackDef> {
  swingsLeft: number;
  perfectBlockRead: boolean;
  riposte: boolean;
  feint: boolean;
  way: Way;
  /** Its target's swings in a row so far (read.ts), and the seconds since the last one started. */
  seen: number;
  sinceSeen: number;
  /** Seconds since the string's first swing started, and the swing at which it decided whether to read it (0: not yet). */
  stringTime: number;
  readAt: number;
  /** It has read the string under way. */
  reading: boolean;
  /** The last swing of the string: its kind and line (read.ts), "" with none. */
  lastSeen: string;
  /** Seconds until it flows into its swing after parrying one (rally.ts); 0: none to come. */
  rallyIn: number;
  /** Fake its heavy now into a quick light from another side (a rally's mix-up). */
  feintInto: boolean;
  /** It has decided how to meet its target's swing under way (a rally's answer). */
  answered: boolean;
  /** Seconds until its danger move may come again. */
  dangerCooldown: number;
  /** Its target's heavies begun in a row, whatever the gaps (evade.ts); a light or a stab starts it over. */
  heaviesSeen: number;
}

export interface SkillAttackData extends AttackState<SkillAttackDef> {
  toSay: Word[];
}

/** `wary`: bristled against a string of swings (lunge.ts). */
export type LungeAttackData = AttackState<LungeDef> & WaryState;
export const LungeAttack = defineComponent<LungeAttackData>("LungeAttack");
export const ChargeAttack = defineComponent<ChargeAttackData>("ChargeAttack");
export const PounceAttack = defineComponent<PounceAttackData>("PounceAttack");
/** `danger`: this slam is its danger move; `dangerCooldown`: seconds until it may be again. */
export interface SlamAttackData extends AttackState<SlamDef> { danger: boolean; dangerCooldown: number }
export const SlamAttack = defineComponent<SlamAttackData>("SlamAttack");
export const WeaponAttack = defineComponent<WeaponAttackData>("WeaponAttack");
export const SkillAttack = defineComponent<SkillAttackData>("SkillAttack");
export interface SidestepData { def: SidestepDef; dir: Vec2 }
export const Sidestep = defineComponent<SidestepData>("Sidestep");
