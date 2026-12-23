import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  Body, Enemy, FIXED_DT, Giant, Health, Player, Stamina, type EnemyDef, type EnemyState, type GiantDef, type PlayerInputData,
  type Vec3,
} from "@infinite-tower/shared";
import { Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, FULL_HP, FULL_STAMINA, IDLE, input, player, STATUE } from "./fixtures.js";

before(() => initPhysics());

const at = (x: number, z: number): Vec3 => ({ x, y: 0.05, z });

/** Numbers the tests own: a giant at the center facing +z, its moves far apart in time unless a test says. */
const DEF: GiantDef = {
  parts: [
    { id: "leftLeg", x: -0.95, z: 0.3, radiusM: 1, hp: 60, damageFactor: 1, open: "always", downs: true },
    { id: "rightLeg", x: 0.95, z: 0.3, radiusM: 1, hp: 60, damageFactor: 1, open: "always", downs: true },
    { id: "fist", x: 0.4, z: 2.3, radiusM: 0.9, hp: 40, damageFactor: 1.3, open: { after: "hammer" } },
    { id: "core", x: 0, z: 1.4, radiusM: 1, hp: 0, damageFactor: 2.5, open: "down" },
  ],
  bodyDamageFactor: 0.5, partReachM: 1.6,
  moves: [
    {
      id: "stomp", fromM: 0, toM: 2.7, minDot: -1, windup: 1.4, lockAt: 0, live: 0.15, recover: 0.9,
      shape: { kind: "ring", innerM: 0, outerM: 5.5, minDot: -1 }, damage: 40, knockback: 0,
      danger: { missOpenTime: 0.5 }, cooldown: 99, firstDelay: 99, needs: ["leftLeg", "rightLeg"], slam: true,
    },
    {
      id: "hammer", fromM: 2.6, toM: 4.4, minDot: 0.6, windup: 1.3, lockAt: 0.35, live: 0.15, recover: 1.3,
      shape: { kind: "circle", aheadM: 2.5, radiusM: 1.7 }, damage: 30, knockback: 12,
      cooldown: 99, firstDelay: 99, needs: ["fist"], again: { belowHpShare: 0.5, windup: 0.9 }, slam: true,
    },
    {
      id: "sweep", fromM: 2.6, toM: 5.4, minDot: 0.3, windup: 1, lockAt: 0.3, live: 0.18, recover: 0.8,
      shape: { kind: "ring", innerM: 2.9, outerM: 5.6, minDot: -0.2 }, damage: 20, knockback: 9,
      cooldown: 99, firstDelay: 99,
    },
  ],
  restTime: 1.1, downTime: 4.5, limpFactor: 0.6, rage: { belowHpShare: 0.5, cooldownFactor: 0.75 },
};

type MoveId = "stomp" | "hammer" | "sweep";
/** Only `use` comes, at once; the others never. */
function giantDef(use: MoveId | null, over: Partial<GiantDef> = {}, turnRate = 1.3): EnemyDef {
  const moves = DEF.moves.map((m) => (m.id === use ? { ...m, firstDelay: 0 } : m));
  return {
    ...STATUE, id: "quarry-warden", maxHp: 1000, radius: 1.6, heightM: 5.6, turnRate, poise: 10,
    keepAway: { nearM: 0, farM: 3 }, attacks: { giant: { ...DEF, moves, ...over } },
  };
}

const BIG = { ...ARENA, radius: 16 };
function fightWith(use: MoveId | null, players: Vec3[] = [at(0, 3)], turnRate = 1.3): Fight {
  return new Fight({
    arena: BIG, players: players.map((p) => player(p)),
    enemies: [{ def: giantDef(use, {}, turnRate), at: at(0, 0), yaw: 0, seed: 7 }],
  });
}

const giantOf = (f: Fight) => f.world.require(f.enemies[0]!, Giant);
const enemyOf = (f: Fight) => f.world.require(f.enemies[0]!, Enemy);
const hpOf = (f: Fight, i = 0) => f.world.require(f.players[i]!, Health).hp;
const giantHp = (f: Fight) => f.world.require(f.enemies[0]!, Health).hp;
const partHp = (f: Fight, id: string) => giantOf(f).partHp[DEF.parts.findIndex((p) => p.id === id)]!;

function stepUntil(f: Fight, state: EnemyState, next: (f: Fight) => PlayerInputData = () => IDLE, seconds = 8): void {
  for (let i = 0; i < seconds / FIXED_DT && enemyOf(f).state !== state; i++) f.step(f.players.map(() => next(f)));
  assert.equal(enemyOf(f).state, state, `never got to ${state}`);
}

/** Facing the giant's center from where the player stands. */
/** Puts a player there, collider and all. */
function moveTo(f: Fight, i: number, x: number, z: number): void {
  const body = f.world.require(f.players[i]!, Body);
  Object.assign(body.pos, { x, z });
  f.physics.place(body.collider, body.pos);
}

const facing = (f: Fight, over: Partial<PlayerInputData> = {}, i = 0): PlayerInputData => {
  const me = f.world.require(f.players[i]!, Body).pos, d = Math.hypot(me.x, me.z) || 1;
  return input({ aimX: -me.x / d, aimZ: -me.z / d, ...over });
};

/** Swings lights at it until `hits` have landed (or time runs out); returns the hit events on the giant. */
function swingAt(f: Fight, hits: number, seconds = 12): Extract<FightEvent, { type: "hit" }>[] {
  const landed: Extract<FightEvent, { type: "hit" }>[] = [];
  for (let i = 0; i < seconds / FIXED_DT && landed.length < hits; i++) {
    f.step([facing(f, { attack: i % 50 < 2 ? "light" : null, way: "lr" })]);
    for (const ev of f.events) if (ev.type === "hit" && ev.target === f.enemies[0]) landed.push(ev);
  }
  return landed;
}

describe("a giant's moves", () => {
  test("the hammer winds up its whole wind-up, then lands on a player standing where it comes down", () => {
    const f = fightWith("hammer");
    stepUntil(f, "giantWindup");
    let steps = 0, slammed = false;
    while (enemyOf(f).state === "giantWindup") { f.step([IDLE]); steps++; slammed ||= f.events.some((e) => e.type === "slam"); }
    assert.ok(Math.abs(steps * FIXED_DT - 1.3) <= FIXED_DT, `${steps} steps`);
    assert.ok(slammed, "the ground shakes");
    stepUntil(f, "giantRecover");
    assert.ok(hpOf(f) < FULL_HP, "hit");
  });

  test("running out sideways through its wind-up beats the hammer: it turns slower than you run", () => {
    const f = fightWith("hammer");
    stepUntil(f, "giantWindup");
    stepUntil(f, "giantRecover", () => input({ moveX: 1 }));
    assert.equal(hpOf(f), FULL_HP);
  });

  test("so does a dodge out sideways once its line has locked", () => {
    const f = fightWith("hammer");
    stepUntil(f, "giantWindup");
    stepUntil(f, "giantRecover", (g) => input({ moveX: 1, dodge: enemyOf(g).stateTime > 1.3 - 0.3 }));
    assert.equal(hpOf(f), FULL_HP);
  });

  test("a held guard takes the hammer as stamina, not HP", () => {
    const f = fightWith("hammer");
    stepUntil(f, "giantRecover", (g) => facing(g, { block: true }));
    assert.equal(hpOf(f), FULL_HP);
    assert.ok(f.world.require(f.players[0]!, Stamina).value < FULL_STAMINA);
    assert.notEqual(enemyOf(f).state, "staggered");
  });

  test("the stomp is a danger move: a guard doesn't stop it, a dodge on the beat does", () => {
    const blocked = fightWith("stomp", [at(0, 2.2)]);
    stepUntil(blocked, "giantRecover", (g) => facing(g, { block: true }));
    assert.ok(hpOf(blocked) < FULL_HP, "through the guard");

    const dodged = fightWith("stomp", [at(0, 2.2)]);
    stepUntil(dodged, "giantWindup");
    stepUntil(dodged, "giantRecover", (g) => input({ moveX: 1, dodge: enemyOf(g).stateTime > 1.4 - 0.08 }));
    assert.equal(hpOf(dodged), FULL_HP);
  });

  test("a missed stomp leaves it open longer", () => {
    const f = fightWith("stomp", [at(0, 2.2)]);
    stepUntil(f, "giantWindup");
    stepUntil(f, "giantRecover", (g) => input({ moveX: 1, dodge: enemyOf(g).stateTime > 1.4 - 0.08 }));
    assert.ok(Math.abs(enemyOf(f).duration - (0.9 + 0.5)) < 1e-9);
  });

  test("the sweep passes over a player who stands in close under its arm", () => {
    const f = fightWith("sweep", [at(0, 3.2)]);
    stepUntil(f, "giantWindup");
    // Dodge in, close under it.
    stepUntil(f, "giantRecover", (g) => input({ moveZ: -1, dodge: enemyOf(g).stateTime > 0.4 && enemyOf(g).stateTime < 0.5 }));
    assert.equal(hpOf(f), FULL_HP);
    const stood = fightWith("sweep", [at(0, 3.2)]);
    stepUntil(stood, "giantRecover");
    assert.ok(hpOf(stood) < FULL_HP);
  });

  test("a blow meets every player in it, once each", () => {
    const f = fightWith("stomp", [at(0, 2.2), at(2.2, 0.5)]);
    stepUntil(f, "giantRecover");
    assert.ok(hpOf(f, 0) < FULL_HP && hpOf(f, 1) < FULL_HP);
    assert.equal(FULL_HP - hpOf(f, 0), FULL_HP - hpOf(f, 1));
  });

  test("whom a blow has met is kept by seat, whatever order the world keeps the players in", () => {
    const f = fightWith("stomp", [at(0, 2.2), at(12, 0)]);
    // Seat 0 moved to the back of the world's player store: seat order and store order now differ.
    const first = f.players[0]!, data = f.world.require(first, Player);
    f.world.remove(first, Player);
    f.world.add(first, Player, data);
    stepUntil(f, "giantRecover");
    assert.ok(hpOf(f, 0) < FULL_HP && hpOf(f, 1) === FULL_HP);
    assert.deepEqual(giantOf(f).struck, [0]);
  });

  test("hits never stagger it, whatever its poise", () => {
    const f = fightWith(null);
    swingAt(f, 4);
    assert.notEqual(enemyOf(f).state, "staggered");
  });

  test("under half its HP, the hammer comes down twice", () => {
    const f = fightWith("hammer");
    f.world.require(f.enemies[0]!, Health).hp = 400;
    let slams = 0;
    stepUntil(f, "giantRecover", (g) => { slams += g.events.filter((e) => e.type === "slam").length; return IDLE; });
    // The step that entered recovery had its events too.
    slams += f.events.filter((e) => e.type === "slam").length;
    assert.equal(slams, 2);
  });
});

describe("a giant's parts", () => {
  test("a blow from its side lands on the leg there, at the leg's damage", () => {
    const f = fightWith(null, [at(2.6, 0)], 0);
    const [hit] = swingAt(f, 1);
    assert.equal(hit?.part, "rightLeg");
    assert.ok(partHp(f, "rightLeg") < 60);
    assert.equal(partHp(f, "leftLeg"), 60);
  });

  test("a blow from straight ahead strikes its body, at the body's share", () => {
    const side = fightWith(null, [at(2.6, 0)], 0), front = fightWith(null, [at(0, 3.3)], 0);
    const [onLeg] = swingAt(side, 1), [onBody] = swingAt(front, 1);
    assert.equal(onBody?.part, undefined);
    assert.ok(Math.abs(onBody!.damage - onLeg!.damage * 0.5) < 1e-9);
    assert.equal(giantHp(front), 1000 - onBody!.damage);
  });

  test("breaking a leg brings it down for its time, once; then the core is open, at its own damage", () => {
    const f = fightWith(null, [at(2.6, 0)], 0);
    let broke = false;
    for (let i = 0; i < 20 / FIXED_DT && !broke; i++) {
      f.step([facing(f, { attack: i % 50 < 2 ? "light" : null, way: "lr" })]);
      broke = f.events.some((e) => e.type === "partBreak" && e.part === "rightLeg");
    }
    assert.ok(broke);
    assert.equal(enemyOf(f).state, "giantDown");
    assert.equal(enemyOf(f).duration, 4.5);
    // Round to its front, the core is what's nearest.
    moveTo(f, 0, 0, 3.2);
    const before = giantHp(f);
    const [onCore] = swingAt(f, 1, 2);
    assert.equal(onCore?.part, "core");
    assert.equal(before - giantHp(f), onCore!.damage);
    stepUntil(f, "approach", () => IDLE, 5);
  });

  test("the fist is open only in the hammer's opening; broken, the hammer is gone", () => {
    const f = fightWith("hammer", [at(1.6, 3.2)]);
    assert.notEqual(swingAt(f, 1, 0.5)[0]?.part, "fist");
    stepUntil(f, "giantRecover", () => input({ moveX: 1, moveZ: 0 }));
    const index = DEF.parts.findIndex((p) => p.id === "fist");
    giantOf(f).partHp[index] = 1;
    // Back beside where the fist lies.
    moveTo(f, 0, 1.7, 2.5);
    const hits = swingAt(f, 1, 1.2);
    assert.equal(hits[0]?.part, "fist");
    assert.equal(giantOf(f).broken[index], true);
    giantOf(f).cooldowns = giantOf(f).cooldowns.map(() => 0);
    stepUntil(f, "approach");
    for (let i = 0; i < 2 / FIXED_DT; i++) {
      f.step([IDLE]);
      assert.notEqual(DEF.moves[giantOf(f).move]?.id === "hammer" && enemyOf(f).state === "giantWindup", true);
    }
  });
});

describe("a giant in the fight's state", () => {
  test("saved mid-wind-up and loaded into another fight, both go on the same, hash and all", () => {
    const a = fightWith("hammer", [at(0, 3), at(-3, -3)]);
    stepUntil(a, "giantWindup");
    a.step([IDLE, IDLE]);
    const b = fightWith("hammer", [at(0, 3), at(-3, -3)]);
    b.load(a.save());
    assert.equal(b.hash(), a.hash());
    for (let i = 0; i < 4 / FIXED_DT; i++) {
      const inputs = [facing(a, { attack: i % 40 < 2 ? "light" : null, way: "lr" }, 0), IDLE];
      a.step(inputs);
      b.step(inputs);
    }
    assert.deepEqual(b.save(), a.save());
    assert.equal(b.hash(), a.hash());
  });

  test("its parts' state changes the hash", () => {
    const a = fightWith(null), b = fightWith(null);
    giantOf(b).partHp[0] = 59;
    assert.notEqual(a.hash(), b.hash());
  });
});
