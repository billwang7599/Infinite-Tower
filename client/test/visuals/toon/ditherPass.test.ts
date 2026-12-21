import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Observable, type AbstractMesh, type Material } from "@babylonjs/core";
import { ditherFades, seeThroughWhile } from "../../../src/visuals/toon/ditherPass.js";

const mesh = (visibility: number) => ({ visibility }) as AbstractMesh;
const material = (blends: boolean) => ({ needAlphaBlendingForMesh: () => blends }) as unknown as Material;
const shadowMap = () => {
  const map = { onBeforeBindObservable: new Observable<unknown>(), onAfterUnbindObservable: new Observable<unknown>() };
  return { map, shadows: map };
};

describe("which pass a dithered part is drawn in", () => {
  test("a faded part is drawn opaque, so its depth sorts like a whole one's", () => {
    const m = material(false);
    ditherFades(m);
    assert.equal(m.needAlphaBlendingForMesh(mesh(0.25)), false);
  });

  test("a whole part keeps its material's own answer", () => {
    const opaque = material(false), blended = material(true);
    ditherFades(opaque);
    ditherFades(blended);
    assert.equal(opaque.needAlphaBlendingForMesh(mesh(1)), false);
    assert.equal(blended.needAlphaBlendingForMesh(mesh(1)), true);
  });

  test("while a shadow map draws, a faded part is see-through (a faint shadow), and opaque again after", () => {
    const m = material(false), { map, shadows } = shadowMap();
    ditherFades(m);
    seeThroughWhile(shadows);
    map.onBeforeBindObservable.notifyObservers(null);
    assert.equal(m.needAlphaBlendingForMesh(mesh(0.25)), true);
    assert.equal(m.needAlphaBlendingForMesh(mesh(1)), false);
    map.onAfterUnbindObservable.notifyObservers(null);
    assert.equal(m.needAlphaBlendingForMesh(mesh(0.25)), false);
  });
});
