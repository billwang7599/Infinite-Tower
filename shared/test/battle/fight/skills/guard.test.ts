import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  Body, Enemy, Health, SkillObject, Stamina, type Entity, type PlayerInputData, type Skill,
} from "@infinite-tower/shared";
import { Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, enemy, FULL_HP, FULL_STAMINA, GUARDIAN, input, player, segment, skill } from "../fixtures.js";

before(() => initPhysics());

const WIDE = { ...ARENA, radius: 20 };
const at = (z: number, x = 0) => ({ x, y: 0.05, z });
const BOLT = skill(segment("bolt", ["earth"]));
const NOVA = skill(segment("nova", ["earth"]));
const BEAM = skill(segment("beam", ["earth"]));

/** Me at the middle facing +z, them `gapM` in front facing me. */
function facingOff(gapM: number) {
  const fight = new Fight({ arena: WIDE, duel: true, enemies: [], players: [player(at(0)), player(at(gapM))] });
  return { fight, me: fight.players[0]!, them: fight.players[1]! };
}

type Them = (step: number) => Partial<PlayerInputData>;

/** I cast `cast` on step 1 (chanting on step 0), holding it while `held`; they do `them(step)`. */
function play(fight: Fight, cast: Skill, steps: number, them: Them = () => ({}), held = false): FightEvent[] {
  const events: FightEvent[] = [];
  for (let s = 0; s < steps; s++) {
    const mine = input({ chant: s === 0, cast: s === 1 ? cast : null, castHeld: held && s >= 1 });
    fight.step([mine, input({ aimZ: -1, ...them(s) })]);
    events.push(...fight.events);
  }
  return events;
}

const hpOf = (fight: Fight, e: Entity) => fight.world.require(e, Health).hp;
const staminaOf = (fight: Fight, e: Entity) => fight.world.require(e, Stamina).value;
const hits = (events: FightEvent[], target: Entity) => events.filter((e) => e.type === "hit" && e.target === target);
const blocks = (events: FightEvent[], target: Entity) => events.filter((e) => e.type === "block" && e.target === target);
const firstHitStep = (cast: Skill, gapM: number): number => {
  const { fight, them } = facingOff(gapM);
  for (let s = 0; s < 300; s++) {
    fight.step([input({ chant: s === 0, cast: s === 1 ? cast : null }), input({ aimZ: -1 })]);
    if (hits(fight.events, them).length > 0) return s;
  }
  throw new Error("never hit");
};

describe("a power meeting a guard", () => {
  test("a held block stops a Bolt for a chip and stamina; from behind it lands whole", () => {
    const open = facingOff(6);
    play(open.fight, BOLT, 150);
    const whole = FULL_HP - hpOf(open.fight, open.them);
    assert.ok(whole > 0, "it lands on someone standing there");

    const { fight, me, them } = facingOff(6);
    const events = play(fight, BOLT, 150, () => ({ block: true }));
    assert.equal(blocks(events, them).length, 1, "one block, by the guard");
    assert.equal(hits(events, them).length, 0);
    const chip = FULL_HP - hpOf(fight, them);
    assert.ok(chip > 0 && chip < whole * 0.5, `a chip: ${chip} of ${whole}`);
    assert.ok(blocks(events, them)[0]!.type === "block" && (blocks(events, them)[0] as { by: Entity }).by === me);

    const behind = facingOff(6);
    play(behind.fight, BOLT, 150, () => ({ block: true, aimZ: 1 }));
    assert.equal(FULL_HP - hpOf(behind.fight, behind.them), whole, "a guard facing away stops nothing");
  });

  test("blocking costs stamina by the power's damage, as a heavy's would", () => {
    const idle = facingOff(6), blocked = facingOff(6);
    play(idle.fight, BOLT, 150, () => ({ block: true, aimZ: 1 }));
    play(blocked.fight, BOLT, 150, () => ({ block: true }));
    const spent = staminaOf(idle.fight, idle.them) - staminaOf(blocked.fight, blocked.them);
    assert.ok(spent > 0, `${spent}`);
  });

  test("a block raised just before a Bolt lands is perfect: nothing gets through", () => {
    const hitAt = firstHitStep(BOLT, 6);
    let perfect = 0;
    for (let lead = 1; lead <= 30; lead++) {
      const { fight, them } = facingOff(6);
      const events = play(fight, BOLT, hitAt + 30, (s) => ({ block: s >= hitAt - lead }));
      if (blocks(events, them).some((e) => e.type === "block" && e.perfect)) {
        perfect++;
        assert.equal(hpOf(fight, them), FULL_HP, `pressed ${lead} steps before`);
      }
    }
    assert.ok(perfect > 0, "some press is perfect");
  });

  test("a Bolt passes through a dodge's i-frames and flies on", () => {
    const hitAt = firstHitStep(BOLT, 6);
    let passed = 0;
    for (let lead = 1; lead <= 20; lead++) {
      const { fight, them } = facingOff(6);
      const stoodZ = fight.world.require(them, Body).pos.z;
      let flewPast = false;
      const events: FightEvent[] = [];
      for (let s = 0; s < hitAt + 30; s++) {
        fight.step([
          input({ chant: s === 0, cast: s === 1 ? BOLT : null }),
          input({ aimZ: -1, dodge: s === hitAt - lead }),
        ]);
        events.push(...fight.events);
        for (const [, o] of fight.world.query(SkillObject)) if (o.kind === "bolt" && o.pos.z > stoodZ + 0.5) flewPast = true;
      }
      if (hits(events, them).length === 0 && flewPast) passed++;
    }
    assert.ok(passed > 0, "some dodge lets it through");
  });
});

describe("a Nova", () => {
  test("is blocked by a guard facing its middle", () => {
    const { fight, them } = facingOff(2);
    const events = play(fight, NOVA, 120, () => ({ block: true }));
    assert.equal(blocks(events, them).length, 1);
    assert.equal(hits(events, them).length, 0);
  });

  test("is dodged through: its burst can't touch a dodge's i-frames", () => {
    const hitAt = firstHitStep(NOVA, 2);
    let dodged = 0;
    for (let lead = 1; lead <= 15; lead++) {
      const { fight, them } = facingOff(2);
      const events = play(fight, NOVA, hitAt + 20, (s) => ({ dodge: s === hitAt - lead, moveX: 1 }));
      if (hits(events, them).length === 0 && blocks(events, them).length === 0) dodged++;
    }
    assert.ok(dodged > 0);
  });
});

describe("a Beam held on a guard", () => {
  test("wears it down tick by tick until it breaks, then lands", () => {
    const { fight, them } = facingOff(4);
    fight.world.require(fight.players[0]!, Stamina).value = FULL_STAMINA;
    const events: FightEvent[] = [];
    const left: number[] = [];
    for (let s = 0; s < 60 * 12; s++) {
      const mine = fight.world.require(fight.players[0]!, Stamina);
      mine.value = FULL_STAMINA;
      fight.step([input({ chant: s === 0, cast: s === 1 ? BEAM : null, castHeld: s >= 1 }), input({ aimZ: -1, block: true })]);
      events.push(...fight.events);
      // Up to the break: after it the guard gets its bar back (wear.ts).
      if (blocks(events, them).some((e) => e.type === "block" && e.broken)) continue;
      if (fight.events.some((e) => e.type === "block" && e.target === them)) left.push(staminaOf(fight, them));
    }
    assert.ok(left.length >= 2, `blocked ticks: ${left.length}`);
    assert.ok(left.every((v, i) => i === 0 || v < left[i - 1]! + 1e-9), "each tick takes more");
    assert.ok(blocks(events, them).some((e) => e.type === "block" && e.broken), "the guard breaks");
    assert.ok(hits(events, them).length > 0, "then it lands");
  });
});

describe("an enemy's guard", () => {
  test("a Kobold blocking in front stops a Bolt; its poise pays", () => {
    const fight = new Fight({ arena: WIDE, players: [player(at(0))], enemies: [enemy(GUARDIAN, at(5))] });
    const kobold = fight.enemies[0]!, poise = fight.world.require(kobold, Enemy).poise;
    const events: FightEvent[] = [];
    for (let s = 0; s < 200; s++) {
      fight.step([input({ chant: s === 60, cast: s === 61 ? BOLT : null })]);
      events.push(...fight.events);
    }
    assert.equal(blocks(events, kobold).length, 1);
    assert.equal(hits(events, kobold).length, 0);
    assert.ok(fight.world.require(kobold, Enemy).poise < poise);
  });
});
