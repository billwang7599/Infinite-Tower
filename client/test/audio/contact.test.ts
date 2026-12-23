import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  blockLayers, breakLayers, grindLayers, hitLayers, nextRally, parryLayers, RALLY_MOST_HEAT, type Contact,
} from "../../src/audio/contact.js";
import { soundDef, SOUNDS, type SoundName } from "../../src/audio/sounds.js";
import { SYNTH_NAMES } from "../../src/audio/synth.js";
import type { Material } from "../../src/visuals/battle/fx/bodies.js";

const names = (c: Contact) => c.layers.map((l) => l.sound).join(" ");
// Roughly how loud and how deep a contact is: its layers' gains, the low ones (thump, toll) counted twice.
const weight = (c: Contact) => c.layers.reduce((sum, l) => sum + (l.gain ?? 1) * (l.sound === "thump" || l.sound === "toll" ? 2 : 1), 0);

describe("contact layers", () => {
  test("every made sound is in the table, and every table sound marked made is made", () => {
    for (const name of SYNTH_NAMES) assert.equal(soundDef(name).synth, true, name);
    for (const name of Object.keys(SOUNDS) as SoundName[]) {
      if (soundDef(name).synth) assert.ok((SYNTH_NAMES as readonly string[]).includes(name), name);
    }
  });

  test("each body material sounds its own", () => {
    const mats: Material[] = ["flesh", "fur", "scales", "metal", "wood", "slime"];
    const heard = mats.map((material) => JSON.stringify(hitLayers({ weight: "light", material, weapon: true }).layers));
    assert.equal(new Set(heard).size, mats.length);
  });

  test("the ladder: each contact heavier than the one before", () => {
    const ladder: [string, Contact][] = [
      ["light", hitLayers({ weight: "light", material: "fur", weapon: true })],
      ["heavy", hitLayers({ weight: "heavy", material: "fur", weapon: true })],
      ["blow", hitLayers({ weight: "heavy", material: "fur", weapon: true, blow: true })],
      ["danger", hitLayers({ weight: "heavy", material: "fur", weapon: true, blow: true, danger: true })],
      ["kill", hitLayers({ weight: "heavy", material: "fur", weapon: true, blow: true, danger: true, kill: true })],
    ];
    for (let i = 1; i < ladder.length; i++) {
      assert.ok(weight(ladder[i]![1]) > weight(ladder[i - 1]![1]), `${ladder[i]![0]} over ${ladder[i - 1]![0]}`);
    }
    assert.ok(weight(breakLayers()) > weight(grindLayers()));
  });

  test("a perfect block and a parry share no layer that leads them", () => {
    const perfect = blockLayers({ perfect: true, steel: true }), parry = parryLayers(0);
    assert.ok(names(perfect).includes("bell") && !names(parry).includes("bell"));
    assert.notEqual(perfect.layers[1]!.sound, parry.layers[0]!.sound);
  });

  test("a rally heats as parries chain, rings higher, and stops at the most", () => {
    let rally = nextRally(null, 0);
    assert.equal(rally.heat, 0);
    for (let i = 1; i <= 10; i++) rally = nextRally(rally, i * 30);
    assert.equal(rally.heat, RALLY_MOST_HEAT);
    assert.ok(parryLayers(3).layers[0]!.rate! > parryLayers(0).layers[0]!.rate!);
    assert.ok(weight(parryLayers(4)) > weight(parryLayers(1)));
    assert.equal(nextRally(rally, 10 * 30 + 1000).heat, 0, "a long pause cools it");
  });

  test("only the big ones duck the rest", () => {
    assert.equal(hitLayers({ weight: "heavy", material: "flesh", weapon: true }).duckS, undefined);
    assert.ok(hitLayers({ weight: "light", material: "flesh", weapon: true, kill: true }).duckS! > 0);
    assert.ok(breakLayers().duckS! > 0);
  });
});
