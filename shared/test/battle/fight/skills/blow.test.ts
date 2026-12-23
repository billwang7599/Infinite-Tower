/** A power on a broken guard: a Bolt's or a Nova's landing is its one big blow, as a sword's is; a Beam's tick never. */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Health, type Skill } from "@infinite-tower/shared";
import { Fight, initPhysics, WEAR, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, enemy, input, player, segment, skill, STATUE } from "../fixtures.js";

before(() => initPhysics());

const BOLT = skill(segment("bolt", ["earth"]));
const NOVA = skill(segment("nova", ["fire"]));
const BEAM = skill(segment("beam", ["earth"]));

/** Casts `cast` at a foe 2.5 m ahead, its guard broken (a long break) or not; its hits on it. */
function castAt(cast: Skill, broken: boolean, steps = 200, held = false) {
  const fight = new Fight({
    arena: { ...ARENA, radius: 20 }, players: [player({ x: 0, y: 0.05, z: 0 })],
    enemies: [enemy({ ...STATUE, maxHp: 10_000 }, { x: 0, y: 0.05, z: 2.5 })],
  });
  const it = fight.enemies[0]!, health = fight.world.require(it, Health);
  if (broken) health.guardBroken = 60;
  const hits: FightEvent[] = [];
  for (let s = 0; s < steps; s++) {
    fight.step([input({ aimZ: 1, locked: 0, chant: s === 0, cast: s === 1 ? cast : null, castHeld: held && s >= 1 })]);
    hits.push(...fight.events.filter((e) => e.type === "hit" && e.target === it));
  }
  return { hits, guardBroken: health.guardBroken };
}
const dealt = (e: FightEvent | undefined) => (e?.type === "hit" ? e.damage : 0);

describe("a power cashes in a broken guard as a blade does", () => {
  for (const [name, cast] of [["Bolt", BOLT], ["Nova", NOVA]] as const) {
    test(`a ${name} that lands is the one big blow: the blow's factor, blow on the hit, and the break ends`, () => {
      const open = castAt(cast, false), broken = castAt(cast, true);
      assert.ok(open.hits.length > 0 && broken.hits.length > 0);
      assert.ok(Math.abs(dealt(broken.hits[0]) - dealt(open.hits[0]) * WEAR.blowFactor) < 1e-6,
        `${dealt(broken.hits[0])} vs ${dealt(open.hits[0])}`);
      assert.ok(broken.hits[0]!.type === "hit" && broken.hits[0]!.blow === true);
      assert.equal(broken.guardBroken, 0);
    });
  }

  test("a Beam's ticks neither get the factor nor use the break up", () => {
    const open = castAt(BEAM, false, 90, true), broken = castAt(BEAM, true, 90, true);
    assert.ok(broken.hits.length > 1);
    assert.equal(dealt(broken.hits[0]), dealt(open.hits[0]));
    assert.ok(broken.hits.every((e) => e.type === "hit" && !e.blow));
    assert.ok(broken.guardBroken > 0, "still broken for a blow");
  });
});
