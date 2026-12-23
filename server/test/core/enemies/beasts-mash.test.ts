/**
 * Mashing doesn't pay against the first beasts, and a beginner still wins (plan/combat-v2.md, "spamming lights
 * should lose"): seeded headless fights of each way of playing (fixtures/styles.ts), with the starting shortsword.
 * They check the shape of each matchup, not exact numbers: balance itself is judged by playing.
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Enemy, FIXED_DT, Health, IDLE_INPUT, type EnemyDef, type PlayerInputData } from "@infinite-tower/shared";
import { initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { openRoom, setupWith } from "../../fixtures/fight.js";
import { tally } from "../../fixtures/styles.js";

before(() => initPhysics());

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const BOAR = ENEMIES["wild-boar"].def, WOLF = ENEMIES["grey-wolf"].def;

for (const [name, def] of [["Wild Boar", BOAR], ["Grey Wolf", WOLF]] as const) {
  describe(`the ${name} against each way of playing`, () => {
    test("pure mashing wins under half its fights, and those only nearly dead", () => {
      const masher = tally(def, "masher", SEEDS);
      assert.ok(masher.wins < SEEDS.length / 2, `masher won ${masher.wins} of ${SEEDS.length}`);
      if (masher.wins > 0) assert.ok(masher.hpLost >= 60, `its wins cost ${masher.hpLost.toFixed(0)} HP`);
    });

    test("a beginner who blocks and hits back wins, and so does a sloppy one", () => {
      const blocker = tally(def, "blocker", SEEDS), beginner = tally(def, "beginner", SEEDS);
      assert.equal(blocker.wins, SEEDS.length, "blocker");
      assert.ok(beginner.wins >= SEEDS.length * 0.9, `beginner won ${beginner.wins}`);
    });

    test("meeting and dodging win every fight, nearly unhurt", () => {
      for (const style of ["meeter", "dodger"] as const) {
        const t = tally(def, style, SEEDS);
        assert.equal(t.wins, SEEDS.length, style);
        assert.ok(t.hpLost <= 5, `${style} lost ${t.hpLost.toFixed(1)} HP`);
      }
      assert.ok(tally(def, "meeter", SEEDS).meets >= 2, "the meeter really meets");
    });
  });
}

describe("meeting the boar's lunge at 50 ms of ping", () => {
  /** Presses a light `reactTime` after the boar drops its head, each time; its input reaches the server 3 ticks late. */
  function meetsAt(def: EnemyDef, reactTime: number): { meets: number; lunges: number; hpLost: number } {
    const { room, client, play } = openRoom(setupWith(def));
    const it = client.fight.enemies[0]!;
    let meets = 0, lunges = 0, seenAt = -1;
    for (let i = 0; i < Math.round(12 / FIXED_DT) && room.fight.outcome.state === "fighting"; i++) {
      const enemy = client.fight.world.require(it, Enemy);
      if (enemy.state === "lungeWindup" && seenAt < 0) { seenAt = client.fight.steps; lunges++; }
      if (enemy.state !== "lungeWindup") seenAt = -1;
      const input: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: 0, aimZ: 1, way: "lr" };
      if (seenAt >= 0 && client.fight.steps - seenAt === Math.round(reactTime / FIXED_DT)) input.attack = "light";
      play(input, 3);
      meets += room.fight.events.filter((e: FightEvent) => e.type === "meet").length;
    }
    return { meets, lunges, hpLost: 100 - room.fight.world.require(room.fight.players[0]!, Health).hp };
  }

  // A boar that only lunges, and never dies, so every lunge can be met.
  const LUNGER: EnemyDef = { ...BOAR, maxHp: 100_000, attacks: { lunge: BOAR.attacks.lunge! } };

  for (const reactTime of [0.2, 0.25, 0.3]) {
    test(`a cut pressed ${reactTime} s after the head drops meets it on the server too`, () => {
      const { meets, lunges, hpLost } = meetsAt(LUNGER, reactTime);
      assert.ok(lunges >= 3, `${lunges} lunges`);
      assert.ok(meets >= lunges - 1, `met ${meets} of ${lunges}`);
      assert.ok(hpLost < 20, `lost ${hpLost}`);
    });
  }
});
