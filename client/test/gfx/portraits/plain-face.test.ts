import assert from "node:assert/strict";
import { test } from "node:test";
import { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { drawPlainFeatures, type PlainFace } from "../../../src/gfx/portraits/plain-face.js";
import { EYES, SKIN } from "../../../src/gfx/portraits/ramps.js";

const WHITE = "#ffffff", SHADED = "#a9c4e0", LASH = "#111111", iris = EYES.blue;
const OPEN = new Set<string | null>([WHITE, SHADED, ...iris.slice(1, 4)]);

/** The box round the open eye between two columns. */
function open(c: Canvas, left: number, right: number) {
  const at = c.pixels.flatMap((p, i) => (OPEN.has(p) && i % 72 >= left && i % 72 <= right ? [[i % 72, Math.floor(i / 72)] as const] : []));
  const xs = at.map(([x]) => x), ys = at.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x + 1, height: Math.max(...ys) - y + 1 };
}

for (const eyes of ["almond", "heavy"] satisfies PlainFace["eyes"][]) {
  const c = new Canvas(72, 72);
  drawPlainFeatures(c, { eyes, iris, skin: SKIN.light, lash: LASH, lashEnd: "#222222" });
  const near = open(c, 30, 40), far = open(c, 20, 28);

  test(`${eyes} eyes are low and wide, the far one narrower and lower`, () => {
    assert.ok(near.width > near.height, `${near.width} by ${near.height}`);
    assert.ok(far.width >= far.height && far.width < near.width, `${far.width} by ${far.height}`);
    assert.ok(far.y - near.y >= 1 && far.y - near.y <= 2, `${far.y - near.y} lower`);
  });

  test(`the far ${eyes} eye is closed off by its lash on the outside`, () => {
    assert.equal(c.pixels[far.y * 72 + far.x - 1], LASH);
    assert.equal(c.pixels[(far.y + 1) * 72 + far.x - 1], LASH);
  });
}
