import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { coreName, newCore } from "@infinite-tower/shared";
import { battleResultLines, describeItems, fightDecidedLines, type BattleOutcome } from "../../../src/ui/notifications/battleResult.js";

const WIN: BattleOutcome = { won: true, lost: {}, core: newCore(), coreLost: null };
const LOSS: BattleOutcome = { won: false, lost: {}, core: newCore(), coreLost: null };

describe("battleResultLines", () => {
  test("a win says nothing: its drops were in the arena", () => {
    assert.deepEqual(battleResultLines(WIN), []);
  });

  test("dying with items says you died, what you dropped and where it ends up", () => {
    const said = battleResultLines({ ...LOSS, lost: { "boar-meat": 4, "boar-tusk": 1 } });
    const where = "what's left of it lands where the fight began";
    assert.deepEqual(said, [`You died and dropped 4 boar meat, boar tusk; ${where}.`]);
  });

  test("dying with an empty bag still says you died", () => {
    assert.deepEqual(battleResultLines(LOSS), ["You died."]);
  });

  test("dying says what the core lost: the essence it held, or a whole step and where that leaves it", () => {
    assert.deepEqual(battleResultLines({ ...LOSS, coreLost: "fill" }), [
      "You died.", "Your core dims: the essence it held is gone.",
    ]);
    const fellTo = { ...newCore(), steps: 2 };
    assert.deepEqual(battleResultLines({ ...LOSS, core: fellTo, coreLost: "step" }), [
      "You died.", `Your core dims: it falls back to ${coreName(fellTo)}.`,
    ]);
  });

  test("a duel or a spar says nothing back home: the arena told who won", () => {
    assert.deepEqual(battleResultLines({ ...WIN, duel: "Bee" }), []);
    assert.deepEqual(battleResultLines({ ...LOSS, duel: "Bee" }), []);
    assert.deepEqual(battleResultLines({ ...WIN, spar: "Bram" }), []);
    assert.deepEqual(battleResultLines({ ...LOSS, spar: "Bram" }), []);
  });
});

describe("fightDecidedLines (told in the arena, as the fight is decided)", () => {
  test("a fight says it's won, or that your shell breaks", () => {
    assert.deepEqual(fightDecidedLines(WIN), ["The fight is won."]);
    assert.deepEqual(fightDecidedLines(LOSS), ["Your shell breaks."]);
  });

  test("a duel says who won, against whom", () => {
    assert.deepEqual(fightDecidedLines({ ...WIN, duel: "Bee" }), ["You won the duel against Bee."]);
    assert.deepEqual(fightDecidedLines({ ...LOSS, duel: "Bee" }), ["You lost the duel against Bee."]);
  });

  test("a spar says you won it, or that you yielded", () => {
    assert.deepEqual(fightDecidedLines({ ...WIN, spar: "Bram" }), ["You win the spar."]);
    assert.deepEqual(fightDecidedLines({ ...LOSS, spar: "Bram" }), ["You yield to Bram."]);
  });
});

describe("describeItems", () => {
  test("more than one is plural, an 'of' name by its first word; meat, bread and essence don't take one", () => {
    assert.equal(describeItems({ arrow: 20 }), "20 arrows");
    assert.equal(describeItems({ arrow: 1 }), "arrow");
    assert.equal(describeItems({ "copper-coin": 35, "wolf-fang": 2 }), "35 copper coins, 2 wolf fangs");
    assert.equal(describeItems({ "sigil-of-grit": 2 }), "2 sigils of grit");
    const uncounted = { "boar-meat": 3, bread: 2, "boar-essence": 4 } as const;
    assert.equal(describeItems(uncounted), "3 boar meat, 2 bread, 4 boar essence");
  });
});
