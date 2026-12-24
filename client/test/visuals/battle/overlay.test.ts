import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, UniversalCamera, Vector3 } from "@babylonjs/core";
import {
  drawTime, loosedSpeed, WEAPONS, type Hand, type ItemId, type PlayerAction,
} from "@infinite-tower/shared";
import {
  AIM_HUD, aimHud, aimLayout, capMarker, DEATH_SHADE, deathShade, deathShadeCss, LIT_MARK, MARKER_MAX_SHARE, markedFoe, MARK_DIM, MARK_EDGE, meterSpan, onScreen, ringCentreY, ringLights,
  wedgeOf,
} from "../../../src/visuals/battle/overlay.js";
import { playerDoing } from "../../fixtures/players.js";
import { swingAt, waySwingAt } from "../../fixtures/swings.js";

describe("your own aim ring", () => {
  test("lights the wedge on the side the aimed swing comes from", () => {
    assert.equal(wedgeOf("rl"), 0);
    assert.equal(wedgeOf("tb"), 1);
    assert.equal(wedgeOf("lr"), 2);
    assert.equal(wedgeOf("bt"), 3);
  });

  test("shows the aim with no swing going, not only on attack", () => {
    assert.deepEqual(ringLights("lr", null), { lit: 2, stab: false });
  });

  test("a stab shows the centre mark only while it winds up", () => {
    const { liveAt } = swingAt("light", "stab", 0);
    assert.equal(ringLights("tb", waySwingAt("stab", 0)).stab, true);
    assert.equal(ringLights("tb", waySwingAt("stab", liveAt)).stab, false);
    assert.equal(ringLights("tb", waySwingAt("lr", 0)).stab, false);
  });
});

describe("the aim HUD: the ring at the bottom centre, the crosshair at the centre", () => {
  const AIMING: PlayerAction[] = ["draw", "loose", "chant", "cast", "beam"];
  const NOT_AIMING: PlayerAction[] = ["none", "attack", "block", "dodge", "stagger", "bag", "use", "write"];

  test("the ring shows the aim with a sword out, standing, while the fight goes on", () => {
    assert.deepEqual(aimHud(playerDoing("none", 0, "tb"), 10, null, "lr", true).ring, { lit: 2, stab: false });
  });

  test("with a blade in each hand it shows which one swings; otherwise no hand", () => {
    const hud = (rightHand: ItemId | null, leftHand: ItemId | null, active: Hand) =>
      aimHud(playerDoing("none", 0, "tb"), 10, null, "lr", true, null, false,
        { rightHand, leftHand, active }).hand;
    assert.equal(hud("sword", "longsword", "leftHand"), "leftHand");
    assert.equal(hud("sword", "longsword", "rightHand"), "rightHand");
    assert.equal(hud("sword", "wooden-shield", "rightHand"), null);
    assert.equal(hud("sword", "skillbook", "rightHand"), null);
  });

  test("no ring with no sword in hand, once down, or once the fight is decided", () => {
    assert.equal(aimHud(playerDoing("none", 0, null), 10, null, "lr", true).ring, null);
    assert.equal(aimHud(playerDoing("none", 0, "tb"), 0, null, "lr", true).ring, null);
    assert.equal(aimHud(playerDoing("none", 0, "tb"), 10, null, "lr", false).ring, null);
  });

  test("the crosshair shows while a bow is drawn and a skill is chanted, cast or streamed, and not otherwise", () => {
    for (const action of AIMING) assert.equal(aimHud(playerDoing(action, 0), 10, null, "tb", true).crosshair, true);
    for (const action of NOT_AIMING) {
      assert.equal(aimHud(playerDoing(action, 0), 10, null, "tb", true).crosshair, false, action);
    }
  });

  test("no crosshair once down or once the fight is decided", () => {
    assert.equal(aimHud(playerDoing("draw", 0), 0, null, "tb", true).crosshair, false);
    assert.equal(aimHud(playerDoing("draw", 0), 10, null, "tb", false).crosshair, false);
  });

  test("a dot at the centre while the camera is panned; none otherwise, once down or once the fight is decided", () => {
    const dot = (panned: boolean, hp = 10, fighting = true) =>
      aimHud(playerDoing("none", 0, "tb"), hp, null, "tb", fighting, null, panned).dot;
    assert.equal(dot(true), true);
    assert.equal(dot(false), false);
    assert.equal(dot(true, 0), false);
    assert.equal(dot(true, 10, false), false);
  });

  test("casting with a sword in hand shows both", () => {
    const hud = aimHud(playerDoing("cast", 0, "tb"), 10, null, "tb", true);
    assert.ok(hud.ring && hud.crosshair);
  });

  test("the crosshair sits at the overlay's centre whatever its size", () => {
    assert.deepEqual(aimLayout(1920, 1080, 1).crosshair, { x: 960, y: 540 });
    assert.deepEqual(aimLayout(2732, 1536, 2).crosshair, { x: 1366, y: 768 });
  });

  test("the ring sits centred above the bottom edge, by the HUD's pixels", () => {
    assert.deepEqual(aimLayout(1920, 1080, 1).ring, { x: 960, y: 1080 - AIM_HUD.ringAboveBottomPx });
    assert.deepEqual(aimLayout(2732, 1536, 2).ring, { x: 1366, y: 1536 - 2 * AIM_HUD.ringAboveBottomPx });
  });

  test("from behind, the ring sits round your body's point on screen instead", () => {
    const body = { x: 1250, y: 640, pxPerM: 300 };
    assert.deepEqual(aimLayout(1920, 1080, 1, body).ring, { x: 1250, y: 640 });
    assert.deepEqual(aimLayout(1920, 1080, 1, null).ring, aimLayout(1920, 1080, 1).ring);
    const meter = meterSpan(aimLayout(1920, 1080, 1, body));
    assert.equal((meter.left + meter.right) / 2, 1250);
  });

  test("from behind, the ring circles your body by its metres, never smaller than with your body off screen", () => {
    assert.equal(aimLayout(1920, 1080, 2).ringRadiusPx, 2 * AIM_HUD.ringRadiusPx);
    const near = aimLayout(1920, 1080, 1, { x: 900, y: 500, pxPerM: 300 }).ringRadiusPx;
    assert.equal(near, AIM_HUD.bodyRingRadiusM * 300);
    assert.equal(aimLayout(1920, 1080, 1, { x: 900, y: 500, pxPerM: 10 }).ringRadiusPx, AIM_HUD.ringRadiusPx);
    assert.ok(aimLayout(1920, 1080, 1, { x: 900, y: 500, pxPerM: 1e5 }).ringRadiusPx <= 1080 / 3);
  });

  test("following your body, the ring is kept whole on screen", () => {
    for (const at of [{ x: -50, y: -50 }, { x: 1919, y: 1079 }, { x: 4000, y: 300 }]) {
      const { ring, ringRadiusPx } = aimLayout(1920, 1080, 1, { ...at, pxPerM: 300 });
      const margin = ringRadiusPx + AIM_HUD.wedgeLengthPx / 2;
      assert.ok(ring.x >= margin && ring.x <= 1920 - margin, `x ${ring.x}`);
      assert.ok(ring.y >= margin && ring.y <= 1080 - margin, `y ${ring.y}`);
    }
  });

  test("the ring stays whole on screen, and the stab's mark fits inside its wedges", () => {
    assert.ok(AIM_HUD.ringAboveBottomPx > AIM_HUD.ringRadiusPx + AIM_HUD.wedgeLengthPx / 2);
    for (const body of [null, { x: 900, y: 500, pxPerM: 120 }, { x: 900, y: 500, pxPerM: 400 }]) {
      const { stabPx, ringRadiusPx, wedgeLengthPx } = aimLayout(1920, 1080, 1, body);
      assert.ok(stabPx < ringRadiusPx - wedgeLengthPx / 2, `stab ${stabPx} px inside ${ringRadiusPx} px`);
    }
  });

  test("the stab's mark reads beside the swing marks: as tall as one, growing with them", () => {
    for (const body of [null, { x: 900, y: 500, pxPerM: 120 }, { x: 900, y: 500, pxPerM: 400 }]) {
      const { stabPx, wedgeLengthPx, grow } = aimLayout(1920, 1080, 2, body);
      assert.ok(2 * stabPx >= wedgeLengthPx, `stab ${2 * stabPx} px across, a mark ${wedgeLengthPx} px long`);
      assert.ok(Math.abs(stabPx / grow - aimLayout(1920, 1080, 1).stabPx) < 1e-9, "grows as the marks do");
    }
  });

  test("drawing a bow, the meter sits just under the crosshair, wherever the ring is", () => {
    const body = { x: 300, y: 480, pxPerM: 300 };
    for (const [layout, s] of [[aimLayout(1920, 1080, 1, body), 1], [aimLayout(2732, 1536, 2), 2]] as const) {
      const meter = meterSpan(layout, true), { crosshair } = layout;
      assert.equal((meter.left + meter.right) / 2, crosshair.x);
      const below = meter.y - crosshair.y, crossReach = (AIM_HUD.crossGapPx + AIM_HUD.crossArmPx) * s;
      assert.ok(below > crossReach + (AIM_HUD.meterThickPx * s) / 2, `${below} px under, clear of the crosshair`);
      assert.ok(below < 40 * s, `${below} px under, by it`);
    }
  });

  test("neighbouring wedges keep a gap between them", () => {
    const spacingPx = 2 * AIM_HUD.ringRadiusPx * Math.sin(Math.PI / 8);
    assert.ok(spacingPx > AIM_HUD.wedgeLengthPx + AIM_HUD.ringEdgePx);
  });
});

describe("the ring's marks from behind: big enough to read, on any ground, round the chest", () => {
  const inHead = aimLayout(1920, 1080, 1);
  const behind = (pxPerM: number, scale = 1) => aimLayout(1920, 1080, scale, { x: 900, y: 500, pxPerM });

  test("with your body off screen the marks keep their size", () => {
    assert.equal(inHead.wedgeLengthPx, AIM_HUD.wedgeLengthPx);
    assert.equal(inHead.wedgeThickPx, AIM_HUD.wedgeThickPx);
    assert.equal(inHead.edgePx, AIM_HUD.ringEdgePx);
  });

  test("from behind the marks grow with the ring, keeping their shape", () => {
    const near = behind(140);
    const grew = near.ringRadiusPx / inHead.ringRadiusPx;
    assert.ok(grew > 1 && grew < AIM_HUD.markGrowMost, String(grew));
    assert.ok(Math.abs(near.wedgeLengthPx - AIM_HUD.wedgeLengthPx * grew) < 1e-9);
    assert.ok(Math.abs(near.wedgeThickPx - AIM_HUD.wedgeThickPx * grew) < 1e-9);
    assert.ok(Math.abs(near.edgePx - AIM_HUD.ringEdgePx * grew) < 1e-9);
  });

  test("however near the eye, the marks grow only so far; never smaller than with your body off screen", () => {
    assert.equal(behind(1e5).wedgeLengthPx, AIM_HUD.wedgeLengthPx * AIM_HUD.markGrowMost);
    assert.equal(behind(1e5, 2).wedgeLengthPx, 2 * AIM_HUD.wedgeLengthPx * AIM_HUD.markGrowMost);
    assert.equal(behind(10).wedgeLengthPx, AIM_HUD.wedgeLengthPx);
  });

  test("grown, the marks still keep a gap between them and stay whole on screen", () => {
    for (const pxPerM of [140, 300, 1e5]) {
      const layout = aimLayout(1920, 1080, 1, { x: -50, y: 2000, pxPerM });
      assert.ok(2 * layout.ringRadiusPx * Math.sin(Math.PI / 4) > layout.wedgeLengthPx + layout.edgePx);
      assert.ok(layout.ring.y + layout.ringRadiusPx + layout.wedgeThickPx / 2 <= 1080);
      assert.ok(layout.ring.x - layout.ringRadiusPx - layout.wedgeThickPx / 2 >= 0);
    }
  });

  // A dim mark is seen by its fill on dark ground and by its edge on pale ground.
  const rgba = (css: string) => css.match(/[\d.]+/g)!.map(Number) as [number, number, number, number];
  const over = (css: string, ground: readonly number[]) => {
    const [r, g, b, a] = rgba(css);
    return [r, g, b].map((c, i) => c * a + ground[i]! * (1 - a));
  };
  const luma = ([r, g, b]: readonly number[]) => (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
  const GROUNDS = { dirt: [92, 64, 44], grass: [72, 110, 46], sand: [214, 200, 160], snow: [236, 238, 240] };

  test("a dim mark stands out from every ground, by its fill or by its edge", () => {
    for (const [name, ground] of Object.entries(GROUNDS)) {
      const fill = Math.abs(luma(over(MARK_DIM, ground)) - luma(ground));
      const edge = Math.abs(luma(over(MARK_EDGE, ground)) - luma(ground));
      assert.ok(Math.max(fill, edge) > 0.3, `${name}: fill ${fill.toFixed(2)}, edge ${edge.toFixed(2)}`);
      assert.ok(Math.abs(luma(over(MARK_DIM, ground)) - luma(over(MARK_EDGE, ground))) > 0.3, name);
    }
  });

  test("the lit mark stays the one that stands out from the dim ones", () => {
    const dirt = GROUNDS.dirt;
    assert.ok(rgba(MARK_DIM)[3] < rgba(LIT_MARK)[3]);
    assert.ok(Math.abs(luma(over(LIT_MARK, dirt)) - luma(over(MARK_DIM, dirt))) > 0.2);
  });

  test("the ring is centred on the chest, its top mark clear above the head", () => {
    const heightM = 1.4, centerHeight = heightM / 2, feet = 3;
    const centre = ringCentreY(feet + centerHeight, centerHeight, heightM);
    assert.ok(centre - feet > 0.45 * heightM && centre - feet < 0.65 * heightM, String(centre - feet));
    assert.ok(centre + AIM_HUD.bodyRingRadiusM > feet + heightM, "top mark over the head");
    assert.ok(centre - AIM_HUD.bodyRingRadiusM >= feet, "bottom mark above the feet");
  });
});

describe("the draw meter, in the ring's place while a bow is in hand", () => {
  const BOW_ITEM = WEAPONS["training-bow"];
  const FULL = drawTime(BOW_ITEM, "fullTime", 0), MIN = drawTime(BOW_ITEM, "minTime", 0);
  const hud = (action: PlayerAction, t: number, hp = 10, fighting = true) =>
    aimHud(playerDoing(action, t), hp, null, "tb", fighting, BOW_ITEM);
  const speedShare = (t: number) => loosedSpeed(BOW_ITEM, t, 0) / BOW_ITEM.powerMps;
  const near = (got: number | undefined, want: number) => assert.ok(Math.abs((got ?? NaN) - want) < 1e-12, `${got}`);

  test("with a bow in hand it shows, and the ring doesn't", () => {
    const { meter, ...rest } = hud("none", 0);
    assert.deepEqual(rest, { ring: null, crosshair: false, dot: false, hand: null });
    assert.equal(meter?.share, 0);
    near(meter?.minShare, speedShare(MIN));
  });

  test("it fills with the speed the arrow would leave at, and stays full past the full draw", () => {
    near(hud("draw", FULL / 2).meter?.share, speedShare(FULL / 2));
    assert.ok(speedShare(FULL / 2) < 0.5);
    assert.equal(hud("draw", FULL).meter?.share, 1);
    assert.equal(hud("draw", 3 * FULL).meter?.share, 1);
  });

  test("it marks the least draw, where a release looses at once", () => {
    near(hud("draw", 0).meter?.minShare, speedShare(MIN));
    assert.ok(speedShare(MIN) > 0 && speedShare(MIN) < 1);
  });

  test("it's empty while the next arrow is nocked", () => {
    assert.equal(hud("loose", 0.1).meter?.share, 0);
  });

  test("none with a sword in hand, once down, or once the fight is decided", () => {
    assert.equal(aimHud(playerDoing("none", 0, "tb"), 10, null, "tb", true, WEAPONS.sword).meter, null);
    assert.equal(hud("draw", 0.5, 0).meter, null);
    assert.equal(hud("draw", 0.5, 10, false).meter, null);
  });

  test("it lies level across the ring's place, centred, its marks inside it", () => {
    const layout = aimLayout(1920, 1080, 1), span = meterSpan(layout);
    assert.equal((span.left + span.right) / 2, layout.ring.x);
    assert.equal(span.y, layout.ring.y);
    assert.equal(span.right - span.left, AIM_HUD.meterLengthPx);
    const doubled = meterSpan(aimLayout(2732, 1536, 2));
    assert.equal(doubled.right - doubled.left, 2 * AIM_HUD.meterLengthPx);
  });
});

describe("where the overlay puts a point in the world", () => {
  // The engine renders small (the pixel art); the overlay is full size, the same shape.
  const engine = new NullEngine({
    renderWidth: 640, renderHeight: 360, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1,
  });
  const camera = new UniversalCamera("camera", new Vector3(0, 0, -10), new Scene(engine));
  camera.setTarget(Vector3.Zero());
  camera.fov = 0.8;
  const pxPerMAt10M = 1080 / 2 / Math.tan(camera.fov / 2) / 10;
  // Babylon's matrices are 32-bit floats.
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;

  test("what the camera looks at is the overlay's centre, scaled to the overlay's size", () => {
    const at = onScreen({ x: 0, y: 0, z: 0 }, camera, 1920, 1080)!;
    assert.ok(near(at.x, 960) && near(at.y, 540), `${at.x}, ${at.y}`);
    assert.ok(near(at.pxPerM, pxPerMAt10M), String(at.pxPerM));
  });

  test("right and up in the view are right and up on screen, a metre across the scale's pixels", () => {
    const at = onScreen({ x: 1, y: 1, z: 0 }, camera, 1920, 1080)!;
    assert.ok(near(at.x, 960 + pxPerMAt10M), String(at.x));
    assert.ok(near(at.y, 540 - pxPerMAt10M), String(at.y));
  });

  test("farther away is smaller", () => {
    assert.ok(near(onScreen({ x: 0, y: 0, z: 10 }, camera, 1920, 1080)!.pxPerM, pxPerMAt10M / 2));
  });

  test("behind the camera, or nearer than it draws, isn't on screen", () => {
    assert.equal(onScreen({ x: 0, y: 0, z: -12 }, camera, 1920, 1080), null);
    assert.equal(onScreen({ x: 0, y: 0, z: -10 + camera.minZ / 2 }, camera, 1920, 1080), null);
  });
});

describe("the lock marker over the foe", () => {
  test("marks the locked foe while the fight goes on", () => {
    assert.equal(markedFoe(7, "fighting"), 7);
    assert.equal(markedFoe(null, "fighting"), null);
  });

  test("goes once the fight is decided, lost or won, the way the aim ring does", () => {
    assert.equal(markedFoe(7, "lost"), null);
    assert.equal(markedFoe(7, "won"), null);
  });

  test("from close up (the foe at sword's reach, right by the eye) it's shrunk to a cap, its lower tip kept where it was", () => {
    const heightPx = 720, maxPx = MARKER_MAX_SHARE * heightPx;
    const top = { x: 640, y: 0, pxPerM: 280 }, bottom = { x: 640, y: 170, pxPerM: 280 };
    const waist = [{ x: 600, y: 85, pxPerM: 280 }, { x: 680, y: 85, pxPerM: 280 }];
    const [t, b, ...w] = capMarker([top, bottom, ...waist], heightPx);
    assert.ok(Math.abs(b!.y - t!.y - maxPx) < 1e-9, `${b!.y - t!.y} px tall, cap ${maxPx}`);
    assert.deepEqual([b!.x, b!.y], [640, 170], "the lower tip stays just over the head");
    assert.ok(Math.abs(w[1]!.x - w[0]!.x - 80 * maxPx / 170) < 1e-9, "its width shrinks by as much");
  });

  test("from the shoulder view's distance it's drawn as projected, untouched", () => {
    const heightPx = 720, points = [
      { x: 640, y: 100, pxPerM: 110 }, { x: 640, y: 166, pxPerM: 110 }, { x: 620, y: 133, pxPerM: 110 },
    ];
    assert.ok(66 < MARKER_MAX_SHARE * heightPx);
    assert.deepEqual(capMarker(points, heightPx), points);
  });
});

describe("fallen, the picture's edges go quiet", () => {
  const after = (time: number, calm = false, fps = 60) => {
    let share = 0;
    for (let i = 0; i < time * fps; i++) share = deathShade(share, true, calm, 1 / fps);
    return share;
  };

  test("it comes in over its time, never in one step, and stays", () => {
    assert.ok(after(1 / 60) < 0.02);
    assert.ok(Math.abs(after(DEATH_SHADE.inTime / 2) - 0.5) < 0.02);
    assert.equal(after(DEATH_SHADE.inTime + 5), 1);
  });

  test("with Reduce flashes and shake on it comes in more slowly, to the same", () => {
    assert.ok(after(0.7, true) < after(0.7));
    assert.equal(after(DEATH_SHADE.calmInTime + 1, true), 1);
  });

  test("alive, there's none, and it goes if you're up again", () => {
    assert.equal(deathShade(0, false, false, 1 / 60), 0);
    let share = 1;
    for (let i = 0; i < DEATH_SHADE.outTime * 60 + 1; i++) share = deathShade(share, false, false, 1 / 60);
    assert.equal(share, 0);
  });

  test("the middle, where your body lies, stays nearly as it was", () => {
    assert.ok(DEATH_SHADE.middle <= 0.15 && DEATH_SHADE.edge > 0.5);
  });
});

test("the shade is none till you're down, then darkest at the corners and hardly there in the middle", () => {
  assert.equal(deathShadeCss(0), "");
  const alphas = [...deathShadeCss(1).matchAll(/rgba\([^)]*, ([\d.]+)\)/g)].map((m) => Number(m[1]));
  assert.equal(alphas[0], DEATH_SHADE.middle);
  assert.equal(alphas.at(-1), DEATH_SHADE.edge);
  assert.ok(alphas.every((a, i) => i === 0 || a >= alphas[i - 1]!));
  assert.ok(deathShadeCss(0.5) !== deathShadeCss(1));
});
