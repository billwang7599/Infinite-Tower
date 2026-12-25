/**
 * Nim, who picks over the Old Quarry: small, quick and unwashed, a freckled face, bright teal eyes, a grin,
 * red hair yanked up in a bright rag, a patched moss coat too big for her and a hook of old iron on her back.
 */
import { Canvas } from "../canvas.js";
import { drawFeatures } from "../features.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { lock, locks, locksOnSkull } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, PLAYER_HAIRS, SKIN } from "../ramps.js";

const { moss, hide } = CLOTH_B, { cyan } = ACCENTS, { ash } = CLOTH, { cream: rope } = ELDER;
const hair = PLAYER_HAIRS.red, skin = SKIN.light, iris = EYES.teal;

/** Small and quick: a short face on a neat round chin. */
export const nimHead: TiltedHead = {
  skin, line: "#a83f45",
  face: {
    top: 14,
    rows: `22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 22-42 21-42 21-42 21-42 22-42 22-42 22-42
      22-42 22-41 22-40 23-39 24-38 25-37 26-36 27-35 29-33`,
  },
  chinTo: 33,
  neck: "30.6,36 31.4,42 31,46 30,54 42,54 46,45 42.4,42 41.6,38 41.6,33 38,32",
  shade: "29,34 30.4,43 30,53 32.4,53 33,44.6 37,41 42,36.6 43.6,30",
};

export function nim(): Canvas {
  const c = new Canvas(72, 72);

  // The hair's tail: a ragged burst from high on the back of the head.
  c.rim(locks(c, hair, [
    { through: "49,12 58,8 66,14", wide: 6, root: 0.6, tone: 2, seam: 0 },
    { through: "49,13 60,14 66,25", wide: 7, root: 0.6, tone: 2, seam: 0, shine: [0.3, 0.55, 3] },
    { through: "49,14 57,20 57,34", wide: 7, root: 0.6, tone: 1, seam: 0 },
    { through: "49,13 59,18 62,33", wide: 7, root: 0.6, tone: 3, seam: 1, shine: [0.3, 0.5] },
    { through: "49,12 57,12 62,20", wide: 4.6, root: 0.6, tone: 3, seam: 1, shine: [0.4, 0.7] },
  ]), hair[0]);

  // The salvage hook over her back.
  const haft = c.fill("60.4,41! 63.6,42! 57.2,61! 53.9,60!", hide[3]);
  c.edge(haft, hide[0]);
  const hook = c.fill("60.4,43 59.3,37 62.6,32.6 68,33 70.8,37 69.7,42 67.5,41 68,37.6 65.8,35.6 63.2,37 64.1,43", ash[3]);
  c.edge(hook, ash[0]);
  c.line("61.5,38 63.6,34.4 66.9,34.4", ash[5], hook);

  // A coat cut for someone bigger, its collar stood up.
  const far = c.fill("27.4,46 18.8,50 12.3,55 9.1,61 8,72! 25.3,72! 27.4,56", moss[2]);
  c.fill("18.8,52 14.5,57 12.3,72! 17.7,72! 18.8,60 23.1,54", moss[3], far);
  c.edge(far, moss[0]);
  const chest = c.fill("27.4,47 22,52 21,60 21,72! 55.5,72! 56.6,58 53.4,50 45.8,45", ash[2]);
  c.fill("29.6,54 39.3,54 40.4,72! 28.5,72!", ash[3], chest);
  c.line("33.9,56 32.8,62 33.9,72", ash[1], chest);
  const near = c.fill("45.8,47 54.4,49 62,54 65.2,61 66.3,72! 38.2,72! 40.4,58", moss[3]);
  c.fill("38.2,72! 40.4,59 45.8,54 48,72!", moss[1], near);
  c.fill("48,57 51.2,62 52.3,72! 48,72!", moss[2], near);
  c.fill("54.4,52 59.8,56 62,61 58.8,60", moss[4], near);
  c.line("64.2,62 59.8,65 57.7,72", moss[1], near);
  c.edge(near, moss[0]);
  // A patch, big stitches round it.
  const patch = c.fill("51.2,58! 58.8,57! 59.8,64! 52.3,65!", hide[3]);
  c.edge(patch, hide[1]);
  c.fill("53.4,60! 56.6,59.6! 57,62! 53.8,62.4!", hide[4], patch);
  for (const [x, y] of [[50, 60], [50, 63], [54, 56], [58, 56], [60, 59], [61, 62], [54, 66], [58, 65]] as const) c.dot(x, y, rope[2]);

  const neck = drawTiltedNeck(c, nimHead);
  c.line("38.2,39 36.5,45 34.6,49", skin[2], neck);

  // Her bright scarf, wound twice.
  const scarf = c.fill("28.1,45 31.3,48 36.1,49 41,47 44.7,42.6 48.6,42 51.6,44.4 52.3,49 48,55 40.4,58 31.8,57.6 25.3,54 24.2,49 25.3,46", cyan[2]);
  c.fill("27.4,45 31.8,49.6 37.2,51 43.6,47.6 48.6,43 49,46 43.6,51 37.2,54 29.6,52", cyan[3], scarf);
  c.fill("26.4,51 31.8,54.6 38.2,55.6 45.8,52 44.7,54 38.2,57 30.7,56", cyan[1], scarf);
  c.line("29.6,49 35,52 41.5,50 45.8,46.4", cyan[4], scarf);
  c.edge(scarf, cyan[0]);
  const end = c.fill("32.8,54! 39.3,54! 41.5,63! 38.7,62! 36.7,65! 34.6,62.4! 31.8,64!", cyan[2]);
  c.fill("33.9,55! 37.2,55! 37.8,61! 34.6,61!", cyan[3], end);
  c.edge(end, cyan[0]);

  const face = drawTiltedFace(c, nimHead, "20,12 48,12 47,27 44,25 41,19.6 35,17 28,18 24,21.6 20,27");
  const key = { m: "#8f3038", w: "#ffffff", q: skin[2], f: "#e0a184", o: "#e6c0ab" };
  drawFeatures(c, { iris, skin, line: nimHead.line, lids: "round", brows: "arched", nose: "small", lash: "#2b1420", brow: [hair[2], hair[2]] });
  for (const [x, y] of [[24, 35], [28, 34], [30, 35], [36, 34], [34, 33]] as const) c.dot(x, y, key.f, face);
  // A grin that's up to something.
  c.stamp(27, 37, ["......m", "mmmmmm.", ".wwww..", "..qq..."], key);
  // Quarry dust on her cheek.
  c.stamp(37, 35, [".oo", "oo."], key);

  ear(c, skin, "42,26 45.4,24 47.4,26.4 46.6,30.6 43.4,33.4", [[44, 27], [45, 26], [44, 30]]);
  const bare = c.pixels.slice();
  // Dragged up tight off the brow.
  const cap = c.fill("21,23! 19.6,18.6 21.4,13.6 26,9.6 34,7.6 42,8.6 48,11 52,16 49.6,22 47.4,28 45,25! 44,21 40,18.4 34,17 28,18 24,20.6!", hair[2]);
  locksOnSkull(c, hair, { cap, bare, brow: "22,24 24.6,20 28.6,18 34,17 39,18.4 42.6,21 44,25 44,29 22,29", clumps: [
    { through: "45.4,29 47,21 51,14", wide: 4.6, tone: 2, seam: 1, shade: "right" },
    { through: "43.6,24 46,18 51,13", wide: 5, tone: 2, seam: 1, shade: "right", shine: [0.3, 0.6, 3] },
    { through: "40.6,18.6 44,14.6 51,12.4", wide: 5, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "35.6,16.4 40,12.6 50,11.4", wide: 5, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "29.6,17 33,12 46,9.8", wide: 5.6, tone: 3, seam: 1, shade: "right", shine: [0.25, 0.55] },
    { through: "24.6,20 25.6,13.6 38,8.6", wide: 5.6, tone: 3, seam: 1, shade: "right", shine: [0.3, 0.55] },
    { through: "21.6,24 21,17 28,10.6", wide: 4, tone: 3, seam: 1, shade: "right" },
  ] });
  // What wouldn't stay up: a forelock over one side, a wisp before the ear.
  for (const l of [
    { through: "31,12 23,15.6 20.2,23 21,36", wide: 6.4, tone: 3, seam: 1, shine: [0.3, 0.5] as const },
    { through: "36,13 33,16 32.4,18.6 32.8,21", wide: 4, tone: 3, seam: 1 },
    { through: "34,13 30,15.6 27,20 27.4,26", wide: 4.6, tone: 3, seam: 1 },
    { through: "43,18 44.6,24 42.6,34", wide: 3.2, tone: 3, seam: 0 },
  ]) c.rim(lock(c, hair, l), hair[0]);
  // The rag that ties it, knotted with its ends up.
  const knot = c.fill("47,9.6 50.6,8 52.6,16 49.4,17.6", cyan[3]);
  c.fill("50,9 51.4,9 53,16 51,17", cyan[1], knot);
  c.edge(knot, cyan[0]);
  const ears = c.fill("48,9.6! 46,4.4! 50,6! 53,3! 53.4,8! 51,10!", cyan[3]);
  c.edge(ears, cyan[0]);
  c.line("49,8 48,6", cyan[4], ears);
  return c;
}
