import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { AttackKind, Way } from "@infinite-tower/shared";
import { CAMERA_VIEWS } from "../../../src/modes/battle/camera.js";
import { SELF_HEAD_FADE } from "../../../src/visuals/battle/selfFade.js";
import { KOBOLDS, koboldSwing, settledView, watchWindup, type KoboldKind } from "../../fixtures/readFoe.js";

// A locked Kobold's wind-up at sword range, as far as picking rays can tell: in the close view your body and backpack
// (below the head) don't cover its head, sword hand or hilt for long, nor its whole blade; your head covers them at
// most a glance, and wherever it covers them longer the game draws it see-through. How much really shows through the
// head is a picture's question (measured in the browser), not these tests'. In first person its stab's blade shows as
// a blade, not a point. (A low rising cut's tip, down by your legs, may hide behind them.)

const SWINGS: readonly [AttackKind, Way][] = [
  ["light", "tb"], ["light", "bt"], ["light", "lr"], ["light", "rl"], ["heavy", "tb"], ["heavy", "bt"], ["heavy", "lr"],
  ["light", "stab"],
];
const KINDS = Object.keys(KOBOLDS) as KoboldKind[];
/** From pressed in to the edge of its reach. */
const GAPS_M = [1.2, 1.8, 2.4];
/** At most this share of a wind-up may its head, sword hand or hilt be hidden behind you; its whole blade, `BLADE`. */
const MOST_COVERED = 0.25;
const MOST_BLADE_COVERED = 0.1;
const WATCHED = ["head", "sword hand", "hilt"];
/** A spot behind your (whole) head for at most this share of a wind-up is a glance, not hidden: a frame or two. */
const MOST_HEAD_GLANCE = 0.05;

describe("the close view: your own body below the head doesn't hide a Kobold's wind-up", () => {
  for (const gapM of GAPS_M) {
    test(`${gapM} m away: its head, sword hand and hilt each covered at most ${MOST_COVERED} of each wind-up`, () => {
      const view = settledView(CAMERA_VIEWS.close, gapM), worst: string[] = [];
      for (const kind of KINDS) {
        for (const [attack, way] of SWINGS) {
          const what = `${kind} ${attack} ${way}`;
          const { covered, bladeCovered } = watchWindup(kind, koboldSwing(KOBOLDS[kind].weapon, attack, way), view, gapM);
          for (const [spot, share] of Object.entries(covered)) {
            if (WATCHED.includes(spot) && share > MOST_COVERED) worst.push(`${what}: ${spot} ${share.toFixed(2)}`);
          }
          if (bladeCovered > MOST_BLADE_COVERED) worst.push(`${what}: the whole blade ${bladeCovered.toFixed(2)}`);
        }
      }
      assert.deepEqual(worst, []);
    });

    // Today's body at 1.2 m: its head hides a low rising cut's sword hand and hilt, out beside the Kobold's body where
    // the fade doesn't sample (it goes only by where the fighters stand), for up to a tenth of the wind-up, with the
    // head only part faded. The new body's smaller head (n3-build) clears it.
    const todo = gapM === 1.2 ? { todo: "today's body: a low rising cut's hilt behind a part-faded head at 1.2 m" } : {};
    test(`${gapM} m away: your head covers its head, sword hand and hilt at most a glance; any longer, it's see-through`, todo, () => {
      // The framing keeps the foe past your shoulder, so your head needn't fade: it may brush a spot for a frame or two
      // of a wind-up (MOST_HEAD_GLANCE), and wherever it covers one longer, it must be drawn see-through.
      const view = settledView(CAMERA_VIEWS.close, gapM), solid: string[] = [];
      for (const kind of KINDS) {
        for (const [attack, way] of SWINGS) {
          const { headCovered, headSeen } = watchWindup(kind, koboldSwing(KOBOLDS[kind].weapon, attack, way), view, gapM);
          const most = Math.max(...WATCHED.map((spot) => headCovered[spot as keyof typeof headCovered]));
          if (most > MOST_HEAD_GLANCE && headSeen > SELF_HEAD_FADE.alpha + 1e-6) {
            solid.push(`${kind} ${attack} ${way}: covered ${most.toFixed(2)}, head drawn ${headSeen.toFixed(2)}`);
          }
        }
      }
      assert.deepEqual(solid, []);
    });
  }
});

describe("first person: the stab's wind-up shows its blade", () => {
  for (const kind of KINDS) {
    test(`${kind}: at the edge of its reach the stab's blade is as long on screen late in its wind-up as the overhead's`, () => {
      const gapM = 2.4, view = settledView(CAMERA_VIEWS.fp, gapM), weapon = KOBOLDS[kind].weapon;
      const stab = watchWindup(kind, koboldSwing(weapon, "light", "stab"), view, gapM, true);
      const over = watchWindup(kind, koboldSwing(weapon, "light", "tb"), view, gapM, true);
      assert.ok(stab.bladeShown.late >= 0.9 * over.bladeShown.late,
        `stab ${stab.bladeShown.late.toFixed(3)}, overhead ${over.bladeShown.late.toFixed(3)}`);
      assert.ok(stab.tellAt <= 0.35, `shows as a blade ${stab.tellAt.toFixed(2)} into its wind-up`);
    });
  }
});
