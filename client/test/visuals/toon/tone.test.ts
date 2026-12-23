import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  bandShare, METALS, MIRROR, mirrorShare, outlineDepthScale, shadeTint, outlineLeastPx, outlineTone, OUTLINE, outlineWidthPx, rimShare, TOON, toHsv, type Rgb,
} from "../../../src/visuals/toon/tone.js";

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const luma = (c: Rgb) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);

describe("the light bands", () => {
  test("light is drawn in a few flat bands, darkest in the shade, full in the light", () => {
    assert.ok(TOON.levels.length >= 2 && TOON.levels.length <= 3);
    assert.equal(TOON.thresholds.length, TOON.levels.length - 1);
    assert.ok(near(bandShare(0), TOON.levels[0]!));
    assert.ok(near(bandShare(1), TOON.levels.at(-1)!));
  });

  test("never darker as the light grows", () => {
    let last = -1;
    for (const t of steps(0, 1.5, 3000)) {
      const b = bandShare(t);
      assert.ok(b >= last - 1e-9, `at ${t}`);
      last = b;
    }
  });

  test("flat inside a band: only a soft edge round each threshold changes", () => {
    const edges = TOON.thresholds.map((at) => [at - TOON.softness, at + TOON.softness] as const);
    const onEdge = (t: number) => edges.some(([a, b]) => t > a && t < b);
    const bands = new Set<string>();
    for (const t of steps(0, 1.5, 3000)) {
      if (!onEdge(t)) bands.add(bandShare(t).toFixed(6));
    }
    assert.equal(bands.size, TOON.levels.length);
  });

  test("the edge is soft, not a hard step", () => {
    const at = TOON.thresholds[0]!;
    const mid = bandShare(at);
    assert.ok(mid > TOON.levels[0]! + 0.01 && mid < TOON.levels[1]! - 0.01);
  });

  test("the shade keeps enough light to read the form in a grim place", () => {
    assert.ok(TOON.levels[0]! >= 0.3);
  });
});

describe("the rim light", () => {
  test("only on the edges seen side-on, nothing facing the eye", () => {
    assert.equal(rimShare(1), 0);
    assert.equal(rimShare(0.7), 0);
    assert.ok(near(rimShare(0), 1));
  });
  test("thin: a narrow band at the silhouette", () => {
    assert.ok(rimShare(0.4) < 0.05);
    assert.ok(rimShare(0.1) > 0.9);
  });
});

describe("the outline's tone", () => {
  const samples: Rgb[] = [
    { r: 0.85, g: 0.62, b: 0.5 }, // skin
    { r: 0.2, g: 0.22, b: 0.27 }, // dark hair
    { r: 0.62, g: 0.66, b: 0.7 }, // steel
    { r: 0.45, g: 0.55, b: 0.18 }, // kobold green
    { r: 0.55, g: 0.12, b: 0.1 }, // oxblood
    { r: 1, g: 1, b: 1 },
    { r: 0, g: 0, b: 0 },
    { r: 0.96, g: 0.85, b: 0.3 }, // bright gold
  ];

  test("darker than the colour it outlines, but never pure black", () => {
    for (const c of samples) {
      const o = outlineTone(c);
      assert.ok(luma(o) < Math.max(luma(c), 0.08), JSON.stringify(c));
      assert.ok(Math.max(o.r, o.g, o.b) >= OUTLINE.minValue - 1e-9, JSON.stringify(c));
    }
  });

  test("keeps a coloured material's hue, and is at least as saturated", () => {
    for (const c of samples) {
      const from = toHsv(c), to = toHsv(outlineTone(c));
      if (from.s < 0.15) continue;
      const dh = Math.min(Math.abs(from.h - to.h), 1 - Math.abs(from.h - to.h));
      assert.ok(dh < 0.03, JSON.stringify(c));
      assert.ok(to.s >= from.s - 1e-9, JSON.stringify(c));
    }
  });

  test("greys get a cool ink tint, not black", () => {
    const o = outlineTone({ r: 0.6, g: 0.6, b: 0.6 });
    assert.ok(o.b > o.r);
    assert.ok(toHsv(o).s > 0.1);
  });

  test("brighter colours keep slightly brighter outlines, so a pale coat's line isn't a hair's", () => {
    assert.ok(luma(outlineTone({ r: 0.9, g: 0.9, b: 0.85 })) > luma(outlineTone({ r: 0.15, g: 0.15, b: 0.14 })));
  });
});

describe("the outline's width", () => {
  test("about the same on screen at any size of window, and never under a pixel", () => {
    assert.ok(near(outlineWidthPx(720), OUTLINE.widthPxAt720));
    assert.ok(near(outlineWidthPx(1440), 2 * OUTLINE.widthPxAt720));
    assert.ok(outlineWidthPx(200) >= 1);
  });
  test("pixelated, never thinner than a pixel block at any depth, so the pixelating can't drop it", () => {
    assert.equal(outlineLeastPx(1), 1);
    for (const block of [2, 3, 4, 6]) assert.ok(outlineLeastPx(block) >= block);
  });
  test("full width up close (your own arms), thinner far off so a far foe isn't all line", () => {
    assert.equal(outlineDepthScale(0.4), 1);
    assert.equal(outlineDepthScale(OUTLINE.fullUntilM), 1);
    assert.ok(outlineDepthScale(30) >= OUTLINE.farShare - 1e-9);
    assert.ok(outlineDepthScale(30) < 1);
    let last = 2;
    for (const d of steps(0.1, 40, 400)) {
      const s = outlineDepthScale(d);
      assert.ok(s <= last + 1e-9);
      last = s;
    }
  });
});

describe("metals", () => {
  test("worn steel is duller and broader than clean metal; neither is a mirror", () => {
    assert.ok(METALS.worn.highlight < METALS.clean.highlight);
    assert.ok(METALS.worn.glossiness < METALS.clean.glossiness);
    for (const m of Object.values(METALS)) assert.ok(m.highlight <= 0.8);
  });
});

describe("the shadow side's tint, from a palette", () => {
  // Skin's base and shadow tones, as a palette draws them: the shadow leans to red.
  const skin = { base: { r: 0.91, g: 0.72, b: 0.6 }, shadow: { r: 0.78, g: 0.5, b: 0.45 } };

  test("takes the hue of the palette's drop from base to shadow: a skin shadow leans pink", () => {
    const t = shadeTint(skin.base, skin.shadow);
    assert.ok(t.r > t.g && t.r > t.b, JSON.stringify(t));
  });

  test("hue only: its brightness is left to the light's bands", () => {
    for (const [base, shadow] of [[skin.base, skin.shadow], [{ r: 0.3, g: 0.5, b: 0.2 }, { r: 0.15, g: 0.3, b: 0.2 }]]) {
      assert.ok(near(luma(shadeTint(base!, shadow!)), 1, 1e-3));
    }
  });

  test("a grey palette, or none, leaves the shade as the light makes it", () => {
    const grey = shadeTint({ r: 0.6, g: 0.6, b: 0.6 }, { r: 0.4, g: 0.4, b: 0.4 });
    for (const c of [grey.r, grey.g, grey.b]) assert.ok(near(c, 1, 1e-6));
    const none = shadeTint({ r: 0.6, g: 0.2, b: 0.2 });
    assert.deepEqual(none, { r: 1, g: 1, b: 1 });
  });

  test("never a wild colour: each channel stays near white", () => {
    const t = shadeTint({ r: 0.9, g: 0.02, b: 0.9 }, { r: 0.1, g: 0.5, b: 0.05 });
    for (const c of [t.r, t.g, t.b]) assert.ok(c >= 0.6 && c <= 1.4, JSON.stringify(t));
  });
});

describe("steel's mirror", () => {
  test("a sky over a ground: brighter reflecting up than down, so a blade darkens as it turns", () => {
    for (const metal of ["worn", "clean"] as const) {
      assert.ok(mirrorShare(0.3, metal) > mirrorShare(-0.3, metal), metal);
    }
  });

  test("a hard horizon: most of the change is right at it", () => {
    const step = mirrorShare(0.05, "clean") - mirrorShare(-0.05, "clean");
    const whole = mirrorShare(0.7, "clean") - mirrorShare(-1, "clean");
    assert.ok(step > 0.8 * whole);
  });

  test("worn steel mirrors less than clean; nothing but metal mirrors at all", () => {
    assert.ok(METALS.worn.mirror < METALS.clean.mirror);
    for (const y of steps(-1, 1, 40)) assert.equal(mirrorShare(y, null), 1);
  });

  test("never chrome: the ground never goes black and the glint never blows far past full", () => {
    for (const metal of ["worn", "clean"] as const) {
      for (const y of steps(-1, 1, 200)) {
        const m = mirrorShare(y, metal);
        assert.ok(m >= 0.5 && m <= 1.25, `${metal} at ${y}: ${m}`);
      }
    }
    assert.ok(MIRROR.ground >= 0.4);
  });
});

describe("a fighter's light", () => {
  test("rolls off in bright sun, so the noon sun draws the ramps' own colours, not all of them up at the cap", async () => {
    const { fighterGain } = await import("../../../src/visuals/toon/tone.js");
    const lit = (full: number) => full * fighterGain(full);
    assert.ok(lit(2.7) > 1.2 && lit(2.7) < 1.7, `noon ${lit(2.7)}`);
    assert.ok(lit(0.3) > 0.27, "dim light is left nearly as it is");
    for (const f of steps(0, 4, 40).slice(1)) assert.ok(lit(f + 0.1) > lit(f), "brighter light still draws brighter");
  });
});
