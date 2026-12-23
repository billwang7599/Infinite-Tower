import assert from "node:assert/strict";
import { test } from "node:test";
import { coreGlow } from "../../../src/ui/hud/coreGlow.js";

const alphaOf = (css: string) => Number(/\/ ([\d.]+)\)/.exec(css)![1]);

test("the sphere's glow is its realm's colour, brighter further on, and nothing without a core", () => {
  assert.equal(coreGlow(null), "transparent");
  const first = coreGlow({ steps: 0, fill: 0 } as never), later = coreGlow({ steps: 8, fill: 0 } as never);
  assert.match(first, /^radial-gradient\(closest-side, rgb\(\d+ \d+ \d+ \/ [\d.]+\), transparent\)$/);
  assert.ok(alphaOf(later) >= alphaOf(first));
  assert.ok(alphaOf(later) <= 0.55);
});
