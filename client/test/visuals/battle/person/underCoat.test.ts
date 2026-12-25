import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { allMoves, play, specials } from "../../../fixtures/drawnPath.js";
import { MODELLED } from "../../../fixtures/modelledBody.js";
import { trousersThroughCoat } from "../../../fixtures/showThrough.js";
import { keepPersonMesh } from "../../../../src/visuals/battle/person/mesh.js";
import { hangsWithCoat, partMesh } from "../../../../src/visuals/battle/person/skin.js";

/** Every so many frames, and the most (cm²) that may show: a speck. */
const EVERY = 18, SPECK_CM2 = 1;
/** The moves that swing a thigh furthest. */
const MOVES = [...allMoves("one"), ...specials("one")]
  .filter(({ what }) => /^one (dodge|dash|leap|stagger|heavy (tb|bt))/.test(what));

describe("the coat over a 3D person's legs", () => {
  before(() => keepPersonMesh(MODELLED));
  after(() => keepPersonMesh(null));

  test("the thread down the coat's slit stays on the cloth, as modelled, while the trousers under it slim", () => {
    const part = MODELLED.parts.find((p) => p.material === "wool" && p.region === "torso")!;
    const drawn = partMesh(new Scene(new NullEngine()), "torso", part, MODELLED.bones).getVerticesData("position")!;
    const hangs = hangsWithCoat(part, MODELLED.bones);
    let thread = 0, slimmed = 0;
    for (let v = 0; v < part.positions.length / 3; v++) {
      const off = [0, 1, 2].some((k) => drawn[v * 3 + k] !== part.positions[v * 3 + k]);
      if (hangs(v)) { thread++; assert.ok(!off, `point ${v} left the coat`); } else if (off) slimmed++;
    }
    assert.ok(thread > 0 && slimmed > 100, `${thread} of the thread, ${slimmed} slimmed`);
  });

  for (const move of MOVES) {
    test(`${move.what}: the trousers never come through it`, () => {
      let frame = 0;
      play(move, (p, t) => {
        if (t < 0 || frame++ % EVERY) return;
        const shown = trousersThroughCoat(p);
        assert.ok(shown <= SPECK_CM2, `${shown.toFixed(1)} cm² at ${t.toFixed(2)} s`);
      });
    });
  }
});
