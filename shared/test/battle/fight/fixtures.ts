/** Fights for tests: enemies whose numbers the tests own (like TEST_LEVEL), inputs, and a dump of the state. */
import {
  appliedStrength, FIXED_DT, ActiveHit, BASE_STATS, blankSkillbook, Body, releaseTime, ChargeAttack, emptyBag, Enemy,
  packFor, Health, LungeAttack, maxHpOf, newCore, Player, PLAYER, PlayerInput, PounceAttack, Projectile, Sidestep,
  SkillAttack, Skilled, SkillObject, SlamAttack, Stamina, staminaMaxOf, emptyEquipment, Statuses, STRIKES, SWING_DIRS,
  WeaponAttack, WEAPONS, Wielder, wayStepsAfter, windupTime, type ArenaDef, type MeleeWeapon, type Strike,
  type EnemyDef, type Entity, type LungeDef, type PounceDef, type PlayerInputData, type Segment, type Skill,
  type Stats, type SkillAttackDef, type SlamDef, type Equipment, type Vec3, type WeaponAttackDef,
} from "@infinite-tower/shared";
import { Fight, type EnemySetup, type PlayerSetup } from "@infinite-tower/shared/fight";

export const ARENA: ArenaDef = { radius: 8, theme: "grass-field", place: { x: 0, z: 0, turnRad: 0 } };
/** No HP regen, so HP changes only by what a test does (core-stats.test.ts has the regen). */
export const STATS: Stats = { ...BASE_STATS, healthRegen: 0 };
export const FULL_HP = maxHpOf(STATS);
export const FULL_STAMINA = staminaMaxOf(STATS);

const ENEMY_BASE: EnemyDef = {
  id: "wild-boar", name: "Test", maxHp: 100,
  stats: { ...STATS, skillpower: 0 },
  radius: 0.85, walkSpeed: 0, turnRate: 0, poise: 1000, poiseRegen: 0, staggerTime: 1, attacks: {},
};

/** Stands where it's put and never attacks. */
export const STATUE: EnemyDef = ENEMY_BASE;

/** Stands where it's put, and steps aside from every Bolt aimed at it. */
export const STEPPER: EnemyDef = {
  ...ENEMY_BASE, sidestep: { chance: 1, reactTime: 0.2, leadTime: 0.1, speed: 6, stepTime: 0.45 },
};

const lunge = (over: Partial<LungeDef>): LungeDef => ({
  triggerDist: 2.8, range: 2.6, minDot: 0.35, windup: 0.3, active: 0.18, recover: 0.5, speed: 6,
  damage: 10, knockback: 8, cooldown: 99, firstDelay: 0, ...over,
});

/** Rushes forward for a second when someone is close in front; its hit never reaches anyone, only its body does. */
export const RAM: EnemyDef = {
  ...ENEMY_BASE, turnRate: 3,
  attacks: { lunge: lunge({ triggerDist: 3, range: -1, minDot: 1, windup: 0.1, active: 1, speed: 4, damage: 0 }) },
};

/** Stands still and bites what comes close in front. */
export const BITER: EnemyDef = { ...ENEMY_BASE, turnRate: 3, attacks: { lunge: lunge({}) } };

/** Bites without lunging, so its body never shoves anyone. */
export const STILL_BITER: EnemyDef = { ...BITER, attacks: { lunge: lunge({ speed: 0 }) } };

/** Like the wild boar: walks up, lunges up close, charges from afar. */
export const BOAR: EnemyDef = {
  ...ENEMY_BASE, maxHp: 60, walkSpeed: 3.2, turnRate: 3, poise: 36, poiseRegen: 8,
  attacks: {
    lunge: lunge({ triggerDist: 2.8, windup: 0.65, recover: 0.75, damage: 16, cooldown: 0.6 }),
    charge: {
      minDist: 5, maxDist: 22, range: 1.9, minDot: 0.2, windup: 1.1, lockAt: 0.3, speed: 17, maxChargeTime: 1.6,
      recover: 0.9, stunTime: 2.2, damage: 30, knockback: 15, cooldown: 4.5, firstDelay: 2,
    },
  },
};

export const pounce = (over: Partial<PounceDef>): PounceDef => ({
  circleM: 4, circleSpeed: 3, leapFromM: 5.5, windup: 0.5, lockAt: 0.2, speed: 12, active: 0.35, range: 1.1,
  minDot: 0.5, recover: 0.5, missRecover: 1, hopSpeed: 8, hopTime: 0.3, damage: 12, knockback: 5,
  cooldown: 1.5, cooldownSpread: 1, firstDelay: 1, ...over,
});

/** Like the grey wolf: circles at a distance, leaps in to bite, hops back out. */
export const WOLF: EnemyDef = {
  ...ENEMY_BASE, id: "grey-wolf", radius: 0.5, walkSpeed: 4.5, turnRate: 6, attacks: { pounce: pounce({}) },
};

export const slam = (over: Partial<SlamDef>): SlamDef => ({
  triggerDist: 3, range: 2.6, minDot: 0.5, windup: 1, lockAt: 0.3, active: 0.15, recover: 1.2, damage: 40,
  knockback: 10, cooldown: 0.5, firstDelay: 0.5,
  sweep: {
    range: 2.6, minDot: -1, belowDot: 0.3, windup: 0.6, active: 0.2, recover: 0.8, damage: 15, knockback: 8,
  },
  ...over,
});

export const LURKER: EnemyDef = {
  ...ENEMY_BASE, id: "bog-lurker", radius: 0.9, walkSpeed: 1.5, turnRate: 1.2, attacks: { slam: slam({}) },
};

export const swings = (over: Partial<WeaponAttackDef>): WeaponAttackDef => ({
  triggerDist: 3, minChain: 1, maxChain: 1, heavyShare: 0,
  heavyFeintShare: 0, cooldown: 99, firstDelay: 0, blockReactTime: 0, perfectBlockChance: 0, parryChance: 0,
  ...over,
});

export const SWORDSMAN: EnemyDef = {
  ...ENEMY_BASE, id: "kobold-swordsman", radius: 0.5, turnRate: 3,
  wielder: { hands: { rightHand: "sword" }, armReachM: PLAYER.armReachM },
  attacks: { weapon: swings({}) },
};

export const SWORDSMAN_STRENGTH = appliedStrength({ rightHand: null, leftHand: null, ...SWORDSMAN.wielder!.hands },
  SWORDSMAN.stats.strength);

export const GUARDIAN: EnemyDef = { ...SWORDSMAN, attacks: { weapon: swings({ firstDelay: 999 }) } };

export const casts = (over: Partial<SkillAttackDef>): SkillAttackDef => ({
  skill: { form: "bolt", elements: ["fire"], modifiers: [] }, extras: [], quickCastM: 5, rangeM: 14, wordTime: 0.4,
  cooldown: 1, firstDelay: 0, ...over,
});

export const CASTER: EnemyDef = {
  ...ENEMY_BASE, id: "goblin-warlock", radius: 0.45, walkSpeed: 2.4, turnRate: 4, stats: { ...STATS },
  keepAway: { nearM: 4, farM: 7 }, attacks: { skill: casts({}) },
};

export const armed = (): Equipment => ({ ...emptyEquipment(), rightHand: "sword", leftHand: "skillbook" });

export const player = (at: Vec3, over: Partial<PlayerSetup> = {}): PlayerSetup =>
  ({ at, vitals: { hp: FULL_HP, stamina: FULL_STAMINA }, stats: STATS, core: newCore(), burden: "light",
    gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() }, book: blankSkillbook(),
    ...over });
export const enemy = (def: EnemyDef, at: Vec3, yaw = Math.PI): EnemySetup => ({ def, at, yaw });

/** Seconds from pressing an opening swing in the armed hand until it has recovered, plus a few steps' slack. */
export const swingTime = (attack: Strike = "light", weapon: MeleeWeapon = WEAPONS.sword): number =>
  (wayStepsAfter(weapon, attack, windupTime(weapon, attack, "opening"), appliedStrength(armed(), STATS.strength))
    .endAt + 2) * FIXED_DT;

/** One player against one enemy, both standing on the ground. */
export function duel(def: EnemyDef, playerAt: Vec3, enemyAt: Vec3, enemyYaw = Math.PI): Fight {
  return new Fight({ arena: ARENA, players: [player(playerAt)], enemies: [enemy(def, enemyAt, enemyYaw)] });
}

export const IDLE: PlayerInputData = {
  moveX: 0, moveZ: 0, aimX: 0, aimZ: 1, aimAt: { x: 0, y: 0, z: 0 }, jump: false, attack: null, attackHeld: false,
  heavyHeld: false,  dodge: false, way: null, block: false, switchHand: false, cast: null, castHeld: false, chant: false,
  chantWords: null, write: null, locked: null, bag: false,
  gear: null, use: null,
};
export const input = (over: Partial<PlayerInputData>): PlayerInputData => ({ ...IDLE, ...over });

/** Steps `seconds` of fight, the one player giving `next(step)` each step. */
export function run(fight: Fight, seconds: number, next: (step: number) => PlayerInputData = () => IDLE): void {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) fight.step([next(i)]);
}

export const segment = (
  form: Segment["form"], elements: Segment["elements"] = [], modifiers: Segment["modifiers"] = [],
): Segment => ({ form, elements, modifiers });
export const skill = (...segments: [Segment, ...Segment[]]): Skill => ({ segments });

export function castNow(fight: Fight, cast: Skill, over: Partial<PlayerInputData> = {}): void {
  fight.step([input({ ...over, chant: true })]);
  fight.step([input({ ...over, cast })]);
  run(fight, releaseTime(cast) - FIXED_DT, () => input({ ...over, cast: null }));
}

export const bodyOf = (fight: Fight, e: Entity) => fight.world.require(e, Body);
export const flatDist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);
export const flatRadius = (p: Vec3): number => Math.hypot(p.x, p.z);

/** Every number in the fight's state, in a fixed order: two fights in the same state give the same string. */
export function dumpState(fight: Fight): string {
  const rows = [...fight.players, ...fight.enemies].map((e) => {
    const enemyData = fight.world.get(e, Enemy);
    const hit = fight.world.get(e, ActiveHit);
    return {
      e,
      body: fight.world.get(e, Body),
      health: fight.world.get(e, Health),
      stamina: fight.world.get(e, Stamina),
      player: fight.world.get(e, Player),
      input: fight.world.get(e, PlayerInput),
      // `sense` and `move` are worked out afresh each step before they're read: not part of the state.
      enemy: enemyData && { ...enemyData, def: enemyData.def.id, sense: undefined, move: undefined },
      lunge: fight.world.get(e, LungeAttack)?.cooldown,
      pounce: fight.world.get(e, PounceAttack) && { ...fight.world.get(e, PounceAttack), def: undefined },
      slam: fight.world.get(e, SlamAttack)?.cooldown,
      charge: fight.world.get(e, ChargeAttack) && { ...fight.world.get(e, ChargeAttack), def: undefined },
      weapon: fight.world.get(e, WeaponAttack) && { ...fight.world.get(e, WeaponAttack), def: undefined },
      wielder: fight.world.get(e, Wielder),
      sidestep: fight.world.get(e, Sidestep) && { ...fight.world.get(e, Sidestep), def: undefined },
      skill: fight.world.get(e, SkillAttack) && { ...fight.world.get(e, SkillAttack), def: undefined },
      skilled: fight.world.get(e, Skilled),
      hit: hit && { ...hit, alreadyHit: [...hit.alreadyHit] },
      statuses: fight.world.get(e, Statuses),
    };
  });
  const shots = [...fight.world.query(SkillObject)].map(([, shot]) => shot);
  const arrows = [...fight.world.query(Projectile)]
    .map(([, { shooter, weapon, pos, vel, damage, left, stuck }]) => ({ shooter, weapon, pos, vel, damage, left, stuck }));
  return JSON.stringify({ steps: fight.steps, outcome: fight.outcome, rows, shots, arrows });
}

/**
 * A busy player that only looks at the step number, so two fights get the same inputs whatever happens in them:
 * turning, running in every direction (into the wall too: the arena is small), every strike in turn from every way,
 * blocking, locking on and off, dodging and jumping.
 */
export function busy(step: number): PlayerInputData {
  const turn = step * 0.05, run = Math.floor(step / 40) * 1.3;
  return input({
    aimX: Math.round(Math.sin(turn) * 1000) / 1000, aimZ: Math.round(Math.cos(turn) * 1000) / 1000,
    moveX: Math.round(Math.sin(run) * 1000) / 1000, moveZ: Math.round(Math.cos(run) * 1000) / 1000,
    attack: step % 9 < 2 ? STRIKES[Math.floor(step / 9) % STRIKES.length]! : null,
    way: SWING_DIRS[Math.floor(step / 13) % SWING_DIRS.length]!, block: step % 71 > 50,
    dodge: step % 47 === 0, jump: step % 83 < 10, locked: step % 101 > 30 ? 0 : null,
  });
}
