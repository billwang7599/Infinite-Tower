import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { FIXED_DT, Player, PLAYER, toSteps, Wielder, type EnemyDef, type SwingData } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, enemy, input, player, STATUE, swings, SWORDSMAN } from "../fixtures.js";

before(() => initPhysics());

const fightFar = () => new Fight({
  arena: ARENA, players: [player({ x: 0, y: 0.05, z: -7 })], enemies: [enemy(STATUE, { x: 0, y: 0.05, z: 3 })],
});
const swingOf = (fight: Fight): SwingData | null => fight.world.require(fight.players[0]!, Wielder).swing;
const DASH_STEPS = toSteps(PLAYER.dodge.duration);

/** Every step of the swing, its heavy's key held down throughout. */
function heldOn(fight: Fight, moving: boolean): SwingData[] {
  const seen: SwingData[] = [];
  for (let i = 0; i < 200; i++) {
    fight.step([input({ moveZ: moving ? 1 : 0, heavyHeld: true })]);
    const s = swingOf(fight);
    if (s) seen.push({ ...s });
    else if (seen.length > 0) break;
  }
  return seen;
}

describe("a heavy held out of a dash or a run", () => {
  test("a running heavy, held, carries the run's speed and never charges", () => {
    const fight = fightFar();
    for (let i = 0; i < DASH_STEPS + 6; i++) fight.step([input({ moveZ: 1, dodge: true })]);
    assert.equal(fight.world.require(fight.players[0]!, Player).action, "run");
    fight.step([input({ moveZ: 1, dodge: true, attack: "heavy", heavyHeld: true })]);
    const seen = heldOn(fight, true);
    assert.ok(seen[0]?.burst, "a running strike");
    assert.ok(seen.every((s) => s.move === null && s.charge === 0 && !s.danger));
  });

  test("a dash's heavy, held, never charges either", () => {
    const fight = fightFar();
    fight.step([input({ moveZ: 1, dodge: true })]);
    // Pressed once the dash's i-frames are over, while it still slides.
    const after = toSteps(PLAYER.dodge.iframeEnd) + 1;
    for (let i = 1; i <= after; i++) {
      fight.step([input({ moveZ: 1, attack: i === after ? "heavy" : null, heavyHeld: i === after })]);
    }
    const seen = heldOn(fight, true);
    assert.ok(seen.some((s) => s.burst), "a dash strike");
    assert.ok(seen.every((s) => s.move === null && !s.danger));
  });

  test("standing, the same hold charges (a control)", () => {
    const fight = fightFar();
    fight.step([input({ attack: "heavy", heavyHeld: true })]);
    assert.ok(heldOn(fight, false).some((s) => s.danger));
  });
});

describe("a Kobold's chase strike and its danger move", () => {
  const both: EnemyDef = {
    ...SWORDSMAN, walkSpeed: 2.6, maxHp: 10_000,
    attacks: { weapon: swings({
      triggerDist: 2.6, cooldown: 0.5, burst: { minM: 3, maxM: 6.5, awaySpeed: 1.5 },
      danger: { way: "tb", chargeTime: 0.35, holdTime: 0, damageFactor: 1.6, poiseFactor: 1.5, missOpenTime: 0.75,
        chance: 1, cooldown: 0, firstDelay: 0 },
    }) },
  };

  test("are never one swing, and one never starts while the other is under way", () => {
    const fight = new Fight({
      arena: { ...ARENA, radius: 30 }, players: [player({ x: 0, y: 0.05, z: -1.5 })],
      enemies: [enemy(both, { x: 0, y: 0.05, z: 2 })],
    });
    const foe = fight.enemies[0]!;
    let bursts = 0, dangers = 0, was: SwingData | null = null;
    for (let i = 0; i < 8 / FIXED_DT; i++) {
      // Back off for a second, then stand, again and again: chases and danger swings both come.
      fight.step([input({ moveZ: Math.floor(i * FIXED_DT) % 2 === 0 ? -1 : 0 })]);
      const s = fight.world.require(foe, Wielder).swing;
      if (s) {
        assert.ok(!(s.burst && s.move), "never both");
        if (was && s !== was && was.step < was.endAt && s.step <= 1) assert.fail("a swing started on another's");
        if (s.step <= 1 && s.burst) bursts++;
        if (s.step <= 1 && s.move) dangers++;
      }
      was = s ? { ...s } : null;
    }
    assert.ok(bursts > 0 && dangers > 0, `${bursts} chases, ${dangers} danger swings`);
  });
});
