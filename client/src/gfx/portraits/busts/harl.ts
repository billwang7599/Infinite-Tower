/**
 * Harl, foreman of a quarry nobody works: past sixty, broad and weathered, cropped silver hair and thick side-whiskers,
 * tired blue eyes, a stick of marking chalk behind his ear, a coil of rope over an ash-grey coat.
 */
import { Canvas } from "../canvas.js";
import { drawFeatures } from "../features.js";
import { CLOTH_B, ear } from "../folk-b.js";
import { locks, softenSeams } from "../hair.js";
import { drawTiltedFace, drawTiltedNeck, type TiltedHead } from "../head.js";
import { ACCENTS, CLOTH, ELDER, EYES, SKIN } from "../ramps.js";

const { ash } = CLOTH, { orange } = ACCENTS, { hide } = CLOTH_B, { fur: rope, cream } = ELDER;
const hair = ELDER.hoar, skin = SKIN.tan, iris = EYES.blue;

/** Broad, with a blunt chin. */
export const harlHead: TiltedHead = {
  skin, line: "#8a3f30",
  face: {
    top: 15,
    rows: `22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 22-46 21-46 21-46 21-46 22-46 22-46 22-46 22-46
      22-45 22-44 22-43 23-42 24-41 25-40 26-39 27-38 29-36`,
  },
  chinTo: 36,
  neck: "30,38 31,43 29,53 43,53 50,45 47.6,40 47,34 38,32",
  shade: "28,36 30,45 29,55 32,55 34,48 40,44.6 46,39 49,34 48,30",
};

export function harl(): Canvas {
  const c = new Canvas(72, 72);

  // The heavy coat.
  const far = c.fill("27,46 15,49 7,54 3,61 1,72! 24,72! 25,57", ash[2]);
  c.fill("16,51 9,56 5,63 4,72! 11,72! 12,61 19,54", ash[3], far);
  c.line("20,56 16,62 15,72", ash[1], far);
  c.edge(far, ash[0]);
  const chest = c.fill("27,47 21,52 19,60 20,72! 56,72! 58,58 55,50 47,46", CLOTH.linen[2]);
  c.fill("30,55 40,55 41,72! 28,72!", CLOTH.linen[3], chest);
  c.line("34,57 33,63 34,72", CLOTH.linen[1], chest);
  const near = c.fill("47,48 57,48 65,52 70,60 71,72! 43,72! 44,59", ash[3]);
  c.fill("43,61 48,57 51,72! 43,72!", ash[1], near);
  c.fill("52,58 56,63 57,72! 51,72!", ash[2], near);
  c.fill("57,50 63,53 66,58 64,61 60,55", ash[4], near);
  c.line("60,60 58,65 59,72", ash[1], near);
  c.line("68,62 64,65 62,72", ash[2], near);
  c.edge(near, ash[0]);
  const lapel = c.fill("22,50 27,55 31,72! 20,72! 19,57", ash[3]);
  c.fill("20,57 24,59 27,72! 20,72!", ash[2], lapel);
  c.edge(lapel, ash[0]);
  c.line("23,52 27,58 29.6,67", ash[5], lapel);

  c.dot(19, 67, ash[0]);

  // A coil of rope, slung from the near shoulder: two fat turns of it, the twist cut across them.
  for (const path of ["58,47 60,52 55,61 45,72! 39,72! 49,60 54,52 53,47", "52,46 53,52 46,61 36,72! 30,72! 40,60 47,52 47,46"]) {
    const turn = c.fill(path, rope[3]);
    turn.forEach((on, i) => {
      const x = i % 72, y = Math.floor(i / 72);
      if (on && (x + y * 3) % 10 < 3) c.pixels[i] = rope[(x + y * 3) % 10 === 0 ? 4 : 1]!;
    });
    c.edge(turn, rope[0]);
  }

  // Neck and an orange neckerchief.
  drawTiltedNeck(c, harlHead);
  c.line("44,38 42,44 39,48", skin[1]);
  c.line("37,48 41,46.4", skin[1]);
  const cloth = c.fill("27,46 31,50.6 37,52 44,49 49.6,43 52.4,44.6 52.6,50 46,55 38,58 30,56.6 26,52", orange[2]);
  c.fill("28,48 32,52 38,53.6 45,50.4 51,45 50.6,48 45,52.6 37,55.6 30,54", orange[3], cloth);
  c.line("30,51.6 36,54 43,52", orange[4], cloth);
  c.edge(cloth, orange[0]);
  const ends = c.fill("30,55! 35,55! 38,61! 34,65! 32,61! 28,64! 27,59!", orange[2]);
  c.fill("31,56! 34,56! 35,60! 33,62! 31,60! 29,62!", orange[3], ends);
  c.edge(ends, orange[0]);

  const face = drawTiltedFace(c, harlHead, "20,13 48,13 48,24 44,23 41,20 34,18.6 27,19 21,22");
  const key = { q: skin[2], m: "#6e2f28" };
  c.line("29,19.6 33,19 37,19.6", skin[2], face);
  drawFeatures(c, { iris, skin, line: harlHead.line, lids: "heavy", brows: "bushy", nose: "strong", lash: "#2e1516", brow: [hair[4], hair[2]], white: "#fbf1e6", shade: "#c3b2ae", dx: 1 });
  c.stamp(27, 39, [".mmmmm.", "m.qq..m"], key);

  // Side-whiskers, thick down to the jaw.
  const whisker = locks(c, hair, [
    { through: "45,27 45,33 41.4,40", wide: 6.4, tone: 2, seam: 1 },
    { through: "44.6,26 43.4,32 38.6,39", wide: 5, tone: 3, seam: 1, shine: [0.4, 0.7] },
    { through: "46,30 46,34 44,38", wide: 4, tone: 2, seam: 0, shade: "right" },
  ]);
  softenSeams(c, hair, whisker);
  ear(c, skin, "46.6,24 50.6,22.4 53,25.4 52,31 48.6,35.6 46.4,33.6", [[48, 27], [49, 25], [50, 25], [49, 30], [48, 31], [49, 29], [51, 27]]);

  // Cropped short, gone back at the temples: a nap over the skull, lit from the front.
  const crop = c.fill("22.6,18! 22.4,15 24.6,12 28.6,9.6 34,8.6 40,9 45,11 48.8,14.6 50.4,19 50,23.4 48.4,24.4 47,28! 44.4,28! 44.4,23! 42.6,19.6 40.6,16 39,17.6 35,16.4 31,17.4 28,15.6 25,18!", hair[2]);
  c.fill("26,12.6 31,10 37,10 41,12 37,14.6 32,14 28,15", hair[3], crop);
  c.fill("43,11 48,14 51,19 50,25 47,25 46.6,18", hair[1], crop);
  for (const p of ["29,10 28,13", "33,10 32.4,13.6", "37,10.6 37,14", "41,12 41.6,15", "31,14 30.4,16"]) c.line(p, hair[4], crop);
  for (const p of ["31,11 30.4,13", "35,11 35,15", "39,12 39.6,15.6", "43,13 44,17", "27,13 26.4,16"]) c.line(p, hair[2], crop);
  for (const p of ["46,14 47.6,18", "45,19 46,23", "33,15 32.6,16.4"]) c.line(p, hair[1], crop);
  c.rim(crop, hair[0]);
  crop.forEach((on, i) => { if (on && !crop[i + 72] && c.pixels[i] !== hair[0]) c.pixels[i] = hair[1]; });
  // The stick of chalk behind his ear.
  const chalk = c.fill("41,20.4! 42.4,18! 55,23.4! 53.6,26.4!", cream[4]);
  c.edge(chalk, hide[1]);
  c.fill("42,18.6! 54.6,24! 54,25.4! 41.6,20!", "#ffffff", chalk);
  c.edge(chalk, hide[1], "down");
  return c;
}
