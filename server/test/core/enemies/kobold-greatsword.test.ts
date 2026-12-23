import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  CHAIN, FIXED_DT, IDLE_INPUT, strikeOf, wayStepsAfter, WEAPONS, Wielder, windupTime, type ChainKind,
} from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { fightWith, gripStrengthOf } from "../../fixtures/fight.js";

before(() => initPhysics());

const GREATSWORD = ENEMIES["kobold-greatsword"].def;
const KOBOLD = ENEMIES["kobold-swordsman"].def;

describe("the Kobold Greatsword", () => {
  test("is the Kobold Swordsman with a greatsword in hand, one that doesn't read strings of swings, its danger move a sweep", () => {
    assert.equal(GREATSWORD.wielder?.hands.rightHand, "kobold-greatsword");
    const { id: _id, name: _name, wielder, sidestep, ...rest } = GREATSWORD;
    const { id: _kid, name: _kname, wielder: koboldWielder, sidestep: koboldStep, ...kobold } = KOBOLD;
    const { read: _read, danger: _danger, ...weapon } = kobold.attacks.weapon!;
    const { danger, ...own } = rest.attacks.weapon!;
    assert.deepEqual({ ...rest, attacks: { ...rest.attacks, weapon: own } }, { ...kobold, attacks: { ...kobold.attacks, weapon } });
    assert.ok(danger && danger.way !== kobold.attacks.weapon!.danger!.way, "a danger move of its own");
    assert.equal(wielder?.armReachM, koboldWielder?.armReachM);
    // It steps out of a charged heavy less often than the Swordsman, and never out of a bolt.
    assert.ok(sidestep?.danger && koboldStep?.danger && sidestep.danger.chance < koboldStep.danger.chance);
    assert.equal(sidestep.chance, 0);
  });

  test("its heavy blade swings slower: a player's wind-ups, by the greatsword's table", () => {
    const fight = fightWith(GREATSWORD, 1), e = fight.enemies[0]!;
    const kinds = Object.keys(CHAIN.windupShare) as ChainKind[];
    let seen = 0;
    for (let i = 0; i < 30 / FIXED_DT && fight.outcome.state === "fighting"; i++) {
      fight.step([IDLE_INPUT]);
      const swing = fight.world.require(e, Wielder).swing;
      if (swing?.step !== 1) continue;
      const strike = strikeOf(swing.attack, swing.way);
      const liveAt = (blade: "kobold-greatsword" | "kobold-blade", kind: ChainKind) =>
        wayStepsAfter(WEAPONS[blade], strike, windupTime(WEAPONS[blade], strike, kind), gripStrengthOf(GREATSWORD)).liveAt;
      const kind = kinds.find((k) => liveAt("kobold-greatsword", k) === swing.liveAt);
      assert.ok(kind, `live at ${swing.liveAt}`);
      assert.ok(swing.liveAt > liveAt("kobold-blade", kind));
      seen++;
    }
    assert.ok(seen > 2);
  });

  test("its own blade never drops: only its essence, besides treasure", () => {
    assert.deepEqual(ENEMIES["kobold-greatsword"].drops.map((d) => d.item), ["kobold-greatsword-essence"]);
  });
});
