/** The head under the hair: a soft anime skull and jaw, ears, and the face, drawn by hand for each way it's seen. */
import { at } from "./body.js";
import { BASE, DEEP, LIGHT, onPicture, OUTLINE, SHADOW, SHINE, type Part, type Stamp, type View } from "./render.js";
import { ringsIn, tube } from "./shape.js";
import { placed, times, type Frame } from "./space.js";

/** The head's size against the first drawing of it: everything on it is measured before this. */
export const HEAD = 1.06;
/** The head's own space. */
export const headFrame = (f: Frame): Frame =>
  ({ at: f.at, x: times(f.x, HEAD), y: times(f.y, HEAD), z: times(f.z, HEAD) });

/** From the chin (0) to the top of the skull; `jaw` widens or narrows it. */
export function skull(neck: Frame, jaw = 1): Part[] {
  const f = headFrame(neck);
  const rings = [
    at(0, 0, 5, 0.6, 1, 1), at(0, 0.7, 4, 2.4 * jaw, 3.2, 3), at(0, 2.4, 2.4, 5.2 * jaw, 5.3, 5), at(0, 5, 1, 8 * jaw, 7, 7),
    at(0, 8, 0.4, 9.3, 8, 8.4), at(0, 12, 0, 9.8, 8.8, 9.6), at(0, 16.5, 0, 8.8, 8.4, 8.8), at(0, 20, -0.2, 6, 6, 6.2),
    at(0, 22, -0.4, 0, 0, 0),
  ];
  const ear = (s: 1 | -1): Part => ({
    shape: tube([[4.6, -0.2, 0.3], [6, 0, 1.1], [8, -0.3, 1.5], [9.6, -0.7, 1.3], [10.4, -0.9, 0]].map(([y, z, d]) =>
      ({ at: placed(f, [s * 9.5, y!, z! - 0.4]), w: Math.min(0.9, d!), d: d! })), f.x, { sides: 10 }),
    ink: "skin", group: "face", bias: -0.3, paint: (_, v) => (v > 0.25 && v < 0.75 ? -0.5 : 0),
  });
  return [
    // Its form is kept flat: a face shaded like a ball is a pillow. Only the jaw's underside and far cheek turn away.
    { shape: tube(ringsIn(f, rings), f.x, { sides: 24, smooth: 4 }), ink: "skin", group: "face", form: 0.35 },
    ear(1), ear(-1),
    // The nose is only a small rise: it shows in the outline from the side.
    { shape: tube(ringsIn(f, [at(0, 7.4, 6.6, 0.4, 0.4), at(0, 6.2, 7, 0.8, 1.3), at(0, 5.4, 6.8, 0.6, 0.7), at(0, 4.9, 6.4, 0, 0)]), f.x, { sides: 8 }),
      ink: "skin", group: "face", form: 0.2 },
  ];
}

export type FaceView = "front" | "quarter" | "side";

/** The eyes someone has; each drawn once a view, right-facing where it faces a side. */
export interface FaceKind { eyes: "round" | "sharp" | "sleepy"; mouth: "smile" | "flat"; brow: "hair" | "line" }

/**
 * Letters: L the lash line (near black), l its softer end, w the white, W its shaded top, i the iris's rim, I its dark,
 * j its light foot, p the pupil, g the glint, b the brow, r a red-pink shade of skin, c the cheek, n the nose, m mouth.
 */
const INKS = {
  L: ["line", OUTLINE], l: ["line", SHADOW], w: ["white", BASE], W: ["white", SHADOW], p: ["iris", OUTLINE],
  I: ["iris", DEEP], i: ["iris", BASE], j: ["iris", LIGHT], g: ["white", SHINE], b: ["hair", DEEP], r: ["skin", SHADOW],
  c: ["blush", LIGHT], n: ["skin", SHADOW], N: ["skin", DEEP], m: ["mouth", DEEP], M: ["mouth", BASE], s: ["skin", LIGHT],
} as const satisfies Stamp["inks"];

type Grid = readonly string[];
interface Drawing { open: Grid; shut: Grid }

const MOUTHS = {
  // Under the nose's dot, by view.
  smile: { front: ["m...m", ".mmm."], quarter: ["m..m", ".mm."], side: ["..m", "mm."] },
  flat: { front: [".mmm."], quarter: ["mmm"], side: ["mm"] },
} as const;

/**
 * Both eyes and what's between, as they look with the light from the upper left, facing front or to the right: each a
 * heavy lash line, a dark iris with a light foot, one glint, and a little white. The brows are the first row.
 */
const EYES: Record<FaceKind["eyes"], Record<FaceView, Drawing>> = {
  round: {
    front: {
      open: [
        "..bbb.....bbb..",
        ".LLLL.....LLLL.",
        "LLIIIL...LIIILL",
        "LwgpII...gpIIwL",
        ".wIpIi...iIpIw.",
        ".WIiji...ijiIW.",
        "..ljjl...ljjl..",
      ],
      shut: [
        "..bbb.....bbb..",
        "...............",
        "...............",
        "...............",
        "L....L...L....L",
        ".LLLL.....LLLL.",
        "...............",
      ],
    },
    quarter: {
      open: [
        "..bbb....bb.",
        ".LLLL...LLL.",
        "LLIIIL.LIIL.",
        "LwgpII.IgpI.",
        ".wIpIi.iIpw.",
        ".WIiji.ijiW.",
        "..ljjl..jl..",
      ],
      shut: [
        "..bbb....bb.",
        "............",
        "............",
        "............",
        "L....L.L..L.",
        ".LLLL...LL..",
        "............",
      ],
    },
    side: {
      open: [
        ".bbb.",
        ".LLLL",
        "LLIIL",
        "LwgpI",
        ".wIpI",
        ".WIij",
        "..lj.",
      ],
      shut: [
        ".bbb.",
        ".....",
        ".....",
        ".....",
        "L...L",
        ".LLL.",
        ".....",
      ],
    },
  },
  sharp: {
    front: {
      open: [
        ".bb.........bb.",
        "...bb.....bb...",
        "LLL.........LLL",
        ".LLLLL...LLLLL.",
        "..wgpI...IgpW..",
        "..WIij...jiIW..",
        "...ll.....ll...",
      ],
      shut: [
        ".bb.........bb.",
        "...bb.....bb...",
        "...............",
        "...............",
        "LL...........LL",
        ".LLLLL...LLLLL.",
        "...............",
      ],
    },
    quarter: {
      open: [
        ".bb.......b.",
        "...bb...bb..",
        "LLL.......L.",
        ".LLLLL.LLLL.",
        "..wgpI.IgpW.",
        "..WIij.jiI..",
        "...ll...l...",
      ],
      shut: [
        ".bb.......b.",
        "...bb...bb..",
        "............",
        "............",
        "LL........L.",
        ".LLLLL.LLL..",
        "............",
      ],
    },
    side: {
      open: [
        ".bb..",
        "...bb",
        "LL...",
        ".LLLL",
        ".wgpI",
        ".WIij",
        "..ll.",
      ],
      shut: [
        ".bb..",
        "...bb",
        ".....",
        ".....",
        "LL...",
        ".LLLL",
        ".....",
      ],
    },
  },
  sleepy: {
    front: {
      open: [
        ".bbbb.....bbbb.",
        "...............",
        "..rrr.....rrr..",
        "LLLLLL...LLLLLL",
        ".wgpI.....gpIw.",
        ".WIij.....IijW.",
        "..ljl.....ljl..",
      ],
      shut: [
        ".bbbb.....bbbb.",
        "...............",
        "..rrr.....rrr..",
        "...............",
        "L....L...L....L",
        ".LLLL.....LLLL.",
        "..rr.......rr..",
      ],
    },
    quarter: {
      open: [
        ".bbbb....bbb",
        "............",
        "..rrr....rr.",
        "LLLLLL.LLLL.",
        ".wgpI...gpI.",
        ".WIij...Iij.",
        "..ljl...lj..",
      ],
      shut: [
        ".bbbb....bbb",
        "............",
        "..rrr....rr.",
        "............",
        "L....L.L..L.",
        ".LLLL...LL..",
        "..rr.....r..",
      ],
    },
    side: {
      open: [
        ".bbb.",
        ".....",
        ".rrr.",
        "LLLLL",
        ".wgpI",
        ".WIij",
        "..lj.",
      ],
      shut: [
        ".bbb.",
        ".....",
        ".rrr.",
        ".....",
        "L...L",
        ".LLL.",
        "..r..",
      ],
    },
  },
};

const mirrored = (rows: Grid): string[] => rows.map((r) => [...r].reverse().join(""));

/** The face as seen this far round: which drawing, and whether it's flipped; none from behind. */
export function faceView(yawRad: number): { view: FaceView; flip: boolean } | null {
  const turn = Math.atan2(Math.sin(yawRad), Math.cos(yawRad)), off = Math.abs(turn) * (180 / Math.PI);
  if (off > 112) return null;
  return { view: off < 22 ? "front" : off < 67 ? "quarter" : "side", flip: turn < 0 };
}

/** Rows below the chin's own: how high the eyes' top row and the mouth sit over it. */
const EYES_UP = 13, MOUTH_UP = 3;

export function face(f: Frame, kind: FaceKind, shut: boolean, view: View): Stamp[] {
  const seen = faceView(view.yawRad);
  if (!seen) return [];
  const [cx, cy] = onPicture(f.at, view), way = seen.flip ? -1 : 1;
  // The face is in front of the neck, and we look down on it a little: so it's drawn a little under the chin's height.
  const chinX = Math.floor(cx) - (seen.flip ? 1 : 0), chinY = Math.round(cy + 0.2);
  // How far toward the way it faces each thing's middle sits.
  const shift = { front: [0, 0, 0], quarter: [4, 6, 6], side: [6, 9, 8] }[seen.view] as readonly number[];
  const lay = (rows: Grid, off: number, up: number, inks: Stamp["inks"] = INKS): Stamp => ({
    at: [chinX + way * off + (seen.flip && rows[0]!.length % 2 === 0 ? 1 : 0), chinY - up],
    rows: seen.flip ? mirrored(rows) : rows, inks, over: ["skin"],
  });
  const eyes = EYES[kind.eyes][seen.view][shut ? "shut" : "open"];
  const nose: Stamp = seen.view === "side" ? lay(["r"], 8, 6) : lay(seen.view === "front" ? ["n"] : ["n", "."], shift[1]!, 6);
  const cheek = seen.view === "front" ? ["cc.........cc"] : seen.view === "quarter" ? ["cc.......c"] : ["cc"];
  return [
    lay(cheek, seen.view === "side" ? 4 : shift[0]!, 6),
    lay(eyes, shift[0]!, EYES_UP), nose, lay(MOUTHS[kind.mouth][seen.view], shift[2]!, MOUTH_UP),
  ];
}
