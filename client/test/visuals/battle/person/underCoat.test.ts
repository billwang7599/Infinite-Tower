import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { allMoves, play, specials } from "../../../fixtures/drawnPath.js";
import { MODELLED } from "../../../fixtures/modelledBody.js";
import { trousersThroughCoat } from "../../../fixtures/showThrough.js";
import { keepPersonMesh } from "../../../../src/visuals/battle/person/mesh.js";

/** Every so many frames, and the most (cm²) that may show: a speck. */
const EVERY = 18, SPECK_CM2 = 1;
/** The moves that swing a thigh furthest. */
const MOVES = [...allMoves("one"), ...specials("one")]
  .filter(({ what }) => /^one (dodge|dash|leap|stagger|heavy (tb|bt))/.test(what));

describe("the coat over a 3D person's legs", () => {
  before(() => keepPersonMesh(MODELLED));
  after(() => keepPersonMesh(null));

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
