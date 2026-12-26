import assert from "node:assert/strict";
import { test } from "node:test";
import { SKY_SHARE_FRAGMENT, SKY_SHARE_SAMPLERS, SKY_SHARE_UBO, SKY_SHARE_UNIFORMS } from "../../../src/visuals/water/skyShare.js";

test("every value the mirrored sky declares is in the uniform buffer, and the other way round", () => {
  const declared = [...SKY_SHARE_UNIFORMS.matchAll(/uniform \w+ (\w+);/g)].map((m) => m[1]);
  assert.deepEqual(declared, SKY_SHARE_UBO.map((u) => u.name));
});

test("its helpers go by names of their own: the clouds' shadows put the same ones in the same shader", () => {
  assert.doesNotMatch(SKY_SHARE_FRAGMENT, /\b(cloudNoise|cloudThreshold|cloudCover|skyGradient)\b/);
  for (const name of SKY_SHARE_SAMPLERS) assert.match(SKY_SHARE_FRAGMENT, new RegExp(`uniform sampler2D ${name};`));
});
