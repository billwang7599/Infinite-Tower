/**
 * The avatar everyone plays, in the hair they picked: bright blue eyes, a choppy fringe, a slate tunic and half-cape
 * edged in crimson.
 */
import type { Look } from "@infinite-tower/shared";
import { Canvas } from "../canvas.js";
import { ACCENTS, CLOTH, METAL, PLAYER_HAIRS } from "../ramps.js";
import { tunic } from "../tunic.js";
import { CROWNS } from "./player-crown.js";
import { fitted, type Crown } from "./player-fit.js";
import { drawHair, drawHairBehind, type HairStyle } from "./player-hair.js";
import { drawHead } from "./player-head.js";
import { PLAYER_HAIR } from "./player-styles.js";

const { slate, leather } = CLOTH, { brass } = METAL, { crimson } = ACCENTS;

type Hair = Partial<Pick<Look, "hair" | "hairColor">>;

export function player({ hair = "short", hairColor = "black" }: Hair = {}, cut: HairStyle = PLAYER_HAIR[hair], crown: Crown = CROWNS.slimmer): Canvas {
  const c = new Canvas(72, 72), ramp = PLAYER_HAIRS[hairColor], style = fitted(cut, crown);
  drawHairBehind(c, ramp, style);

  const { chest } = tunic(c, slate, crimson);
  // The backpack's strap, over the near shoulder and across the chest.
  const strap = c.fill("48,49 53,50 52,57 46,64 38,72! 31,72! 41,63 47,56", leather[3]);
  c.fill("47,57 52,56 47,63 39,72! 35,72! 43,63", leather[2], strap);
  c.edge(strap, leather[0]);
  c.line("48,52 47,57 41,64 34,71", leather[4], strap);
  c.stamp(40, 60, [".yyy.", "yGGGy", "yGgGy", "gGGGg", ".ggg."], { y: brass[4], g: brass[2], G: leather[1] });

  // A short cape thrown over the near shoulder, lined and edged in crimson.
  const cape = c.fill("45,51 54,50 62,53 68,60 71,72! 60,72! 57,66 52,62 47,57", slate[2]);
  c.fill("53,53 60,55 65,61 67,69 62,66 57,60", slate[3], cape);
  c.fill("55,53 60,56 62,60 57,57", slate[4], cape);
  c.line("50,55 56,61 60,67 62,72", slate[1], cape);
  c.line("58,55 64,62 67,71", slate[1], cape);
  c.edge(cape, slate[0]);
  c.line("47,58 52,63 57,67 59,72", crimson[1]);
  c.line("47,57 52,62 57,66 60,72", crimson[3]);
  c.line("47,56 52,61 55,64", crimson[4]);

  c.fill("40,42 47,40 50,44 48,54 40,54", slate[1]);
  drawHead(c, style.browShade);
  c.dot(34, 69, brass[4], chest);
  c.dot(34, 70, brass[2], chest);
  c.stamp(47, 54, [".gyg.", "gyyGg", "yyrRG", "gGRRG", ".GGG."], { g: brass[3], y: brass[5], G: brass[1], r: crimson[4], R: crimson[2] });

  drawHair(c, ramp, style);
  return c;
}
