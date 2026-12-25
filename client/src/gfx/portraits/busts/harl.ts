/**
 * Harl, foreman of a quarry nobody works: past sixty, broad and weathered, cropped silver hair and thick side-whiskers,
 * tired blue eyes, a stick of marking chalk behind his ear, a coil of rope over an ash-grey coat.
 */
import { Canvas } from "../canvas.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, SKIN } from "../ramps.js";

const { ash } = CLOTH, { orange } = ACCENTS, { hide } = CLOTH_B, { cream: rope } = ELDER;
const hair = ELDER.hoar, skin = SKIN.tan, iris = EYES.blue;

/** Broad, the cheeks gone slack beside the mouth, a blunt chin. */
export const harlHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 15,
    rows: `22-46 22-46 22-46 22-46 22-46 22-46 21-46 21-46 21-46 22-46 22-46 21-46 20-46 20-46 20-46 20-46 20-46 21-46 21-46 21-46 21-46 21-45
      20-45 20-44 20-44 21-43 21-42 22-41 23-40 25-39 27-38 29-36`,
  },
  chinTo: 37,
  neck: "30,38 31,46 29,58 46,58 51,48 48,42 47,34 38,32",
  shade: "28,36 30,48 29,58 32,58 34,51 40,47.6 46,42 49,34 48,30",
};

export function harl(): Canvas {
  const c = new Canvas(72, 72);

  // The heavy coat.
  const far = c.fill("27,49 15,52 7,57 3,64 1,72! 24,72! 25,60", ash[2]);
  c.fill("16,54 9,59 5,66 4,72! 11,72! 12,64 19,57", ash[3], far);
  c.line("20,59 16,65 15,72", ash[1], far);
  c.edge(far, ash[0]);
  const chest = c.fill("27,50 21,55 19,63 20,72! 56,72! 58,61 55,53 47,49", CLOTH.linen[2]);
  c.fill("30,58 40,58 41,72! 28,72!", CLOTH.linen[3], chest);
  c.line("34,60 33,66 34,72", CLOTH.linen[1], chest);
  const near = c.fill("47,51 57,51 65,55 70,63 71,72! 43,72! 44,62", ash[3]);
  c.fill("43,64 48,60 51,72! 43,72!", ash[1], near);
  c.fill("52,61 56,66 57,72! 51,72!", ash[2], near);
  c.fill("57,53 63,56 66,61 64,64 60,58", ash[4], near);
  c.line("60,63 58,68 59,72", ash[1], near);
  c.line("68,65 64,68 62,72", ash[2], near);
  c.edge(near, ash[0]);
  const lapel = c.fill("22,53 27,58 31,72! 20,72! 19,60", ash[3]);
  c.fill("20,60 24,62 27,72! 20,72!", ash[2], lapel);
  c.edge(lapel, ash[0]);
  c.line("23,55 27,61 29.6,70", ash[5], lapel);

  // A coil of rope, slung from the near shoulder.
  for (const [path, tone] of [["54,51 53.6,57 47,65 38,72! 33,72! 43,63 49,55 50,50", 3], ["58,52 57.6,58 51,67 45,72! 39,72! 48,65 53.6,57 54,51", 2]] as const) {
    const strand = c.fill(path, rope[tone]);
    c.edge(strand, rope[0]);
    // The lay of it: short slanting turns.
    strand.forEach((on, i) => {
      const x = i % 72, y = Math.floor(i / 72);
      if (on && c.pixels[i] !== rope[0] && (x * 2 + y * 3) % 7 < 2) c.pixels[i] = rope[tone - 1]!;
    });
  }

  // Neck and an orange neckerchief.
  c.fill("44,43 51,42 54,48 50,55 42,55", ash[1]);
  drawTiltedNeck(c, harlHead);
  c.line("44,41 42,47 39,51", skin[1]);
  c.line("37,51 41,49.4", skin[1]);
  const cloth = c.fill("27,49 31,53.6 37,55 44,52 49.6,46 52.4,47.6 52.6,53 46,58 38,61 30,59.6 26,55", orange[2]);
  c.fill("28,51 32,55 38,56.6 45,53.4 51,48 50.6,51 45,55.6 37,58.6 30,57", orange[3], cloth);
  c.line("30,54.6 36,57 43,55", orange[4], cloth);
  c.edge(cloth, orange[0]);
  const ends = c.fill("30,58! 35,58! 38,64! 34,68! 32,64! 28,67! 27,62!", orange[2]);
  c.fill("31,59! 34,59! 35,63! 33,65! 31,63! 29,65!", orange[3], ends);
  c.edge(ends, orange[0]);

  const face = drawTiltedFace(c, harlHead, "20,13 48,13 48,24 44,23 41,20 34,18.6 27,19 21,22");
  const key = {
    k: "#2e1516", w: "#fbf1e6", s: "#c3b2ae", p: iris[0], d: iris[2], l: iris[4], r: skin[1], q: skin[2], h: skin[4], H: skin[5],
    B: hair[4], b: hair[3], g: hair[2], m: "#6e2f28",
  };
  c.line("25,21.4 30,20.6 37,21.4", skin[2], face);
  c.line("27,19 32,18.4 37,18.8", skin[2], face);
  // Bushy brows over tired lids that fold at the outer corner.
  c.stamp(30, 23, [
    "..BBBBBb..",
    "BBBBBBBBb.",
    ".bgbbg.bbb",
    ".qqqqqqq.g",
    "..hhhhhqq.",
    ".rrrrrrrr.",
    ".kkkkkkkkr",
    "..wdpds..r",
    "..sldlrr..",
    "...rrrr...",
    ".q.....q..",
    "..qqqqq...",
  ], key);
  c.stamp(20, 24, [
    "..BBBb..",
    ".BBBBBb.",
    ".bgbbgb.",
    ".qqqqq..",
    "..hhhq..",
    ".rrrrr..",
    ".kkkkk..",
    "..dpdk..",
    "..dlsr..",
    "..rrr...",
    "..qqq...",
  ], key);
  // A big, blunt, sun-reddened nose.
  const red = "#dd8f73";
  c.stamp(21, 31, [
    ".....q..",
    "....nq..",
    "...nnnr.",
    "..nHnnnr",
    ".nHHnnnr",
    ".nnnnnqr",
    "..rnnqr.",
    "...rrr..",
  ], { ...key, n: red, H: "#f3b79a" });
  c.line("30.6,37 34,39.4 35.6,42.6", skin[1], face);
  c.stamp(25, 42, ["mmmmmmmmm.", ".qqqqqq..m", "...hhh...."], key);
  c.stamp(37, 34, [".hhh", "hhh.", ".h.."], key);
  c.line("40,31 42,30.6", skin[2]);
  c.line("40,32.4 42,33", skin[2]);

  // Side-whiskers, thick down to the jaw.
  const whisker = locks(c, hair, [
    { through: "45,27 45,34 41,43", wide: 6.4, tone: 2, seam: 1 },
    { through: "44.6,26 43.4,33 38,41.6", wide: 5, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "46,30 46,36 43.6,41", wide: 4, tone: 2, seam: 0, shade: "right" },
  ]);
  softenSeams(c, hair, whisker);
  ear(c, skin, "46.6,24 50.6,22.4 53,25.4 52,31 48.6,35.6 46.4,33.6", [[48, 27], [49, 25], [50, 25], [49, 30], [48, 31], [49, 29], [51, 27]]);

  // Cropped short and thinning, brushed forward off the crown.
  const cap = c.fill("21.4,20! 20,16.4 22,12.4 26,9.6 32,8 39,8 45,10 49.6,14 51.4,19 51,23.6 48,24 46.6,28 44.6,28 44,22 41,18 34,15.4 26,16", hair[2]);
  const crop = locks(c, hair, [
    { through: "47,13 51,18 50.4,25", wide: 5, tone: 2, seam: 0 },
    { through: "45,12 48,18 46.4,29", wide: 5, tone: 3, seam: 1, shine: [0.2, 0.45] },
    { through: "42,10.6 45.4,15 44.6,23", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.55] },
    { through: "39,9.6 42,13 41.4,19.6", wide: 5, tone: 3, seam: 1, shine: [0.3, 0.6] },
    { through: "36,9 38,12.6 36.4,17.6", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.65] },
    { through: "32,9 32.6,13 30.6,17", wide: 5.4, tone: 3, seam: 1, shine: [0.3, 0.65] },
    { through: "28,9.8 27,13.6 24.8,17.4", wide: 5.4, tone: 3, seam: 1, shine: [0.25, 0.6] },
    { through: "25,11 22.4,15 21.6,21", wide: 4, tone: 3, seam: 1 },
  ], cap);
  softenSeams(c, hair, crop);
  c.rim(crop, hair[0]);
  // The stick of chalk behind his ear.
  const chalk = c.fill("43,21! 44.6,19! 55,24.6! 54,27!", rope[4]);
  c.edge(chalk, hide[1]);
  c.line("45,21 53,25", "#ffffff", chalk);
  return c;
}
