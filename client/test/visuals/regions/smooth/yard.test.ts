import assert from "node:assert/strict";
import { test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { drawnLuminance } from "../../../../src/visuals/mood/grade.js";
import { MOODS } from "../../../../src/visuals/mood/moods.js";
import { SMOOTH_GROUNDS, type GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";
import { lightsAt } from "../../../../src/visuals/sky/lights.js";

// Bram's training yard in the Castle Ward is earth inside tall walls, so at night the moon never reaches its floor and
// only the night's blue sky light does. The wild's dark brown earth under that blue went black there, darker than
// the lawn outside the walls in the same shade.
const at = (kind: "path" | "grass"): GroundSpot => ({ tx: 0, tz: 0, theme: "kingdom", kindAt: () => kind });

function seenInShade(kind: "path" | "grass", t: number): number {
  const look = MOODS.hearth, l = lightsAt(look, t), fill = l.fill.intensity * -l.fill.direction.y;
  const light = l.skyLight.diffuse.scale(l.skyLight.intensity + fill);
  let sum = 0, n = 0;
  for (let u = 0; u < 4; u += 0.13) for (let v = 0; v < 4; v += 0.13) {
    const [r, g, b] = SMOOTH_GROUNDS[kind](u, v, at(kind));
    sum += drawnLuminance(new Color3(r, g, b).multiply(light), look.grade.exposure);
    n++;
  }
  return sum / n;
}

test("Highmere's earth in the night's shade is drawn no darker than its lawn there", () => {
  for (const t of [0.9, 0, 0.1]) {
    const earth = seenInShade("path", t), lawn = seenInShade("grass", t);
    assert.ok(earth >= lawn, `at ${t}: earth ${earth.toFixed(4)} against the lawn's ${lawn.toFixed(4)}`);
  }
});
