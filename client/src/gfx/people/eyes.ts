/**
 * Everyone's eyes and brows, pixel by pixel: a heavy lash line, a dark iris with a light foot, one glint and a little
 * white, the light always from the upper left. Each is drawn facing us, half turned and from the side (to the right).
 *
 * Letters: L the lash line (near black), l its softer end, w the white, W its shaded top, I the iris's dark, i its own
 * colour, j its light foot, p the pupil, g the glint, r a rose shade of skin, b the brow, B its lit top.
 */
export type FaceView = "front" | "quarter" | "side";
export type Grid = readonly string[];
interface Drawing { brow: Grid; open: Grid; shut: Grid }
type Eyes = Record<FaceView, Drawing>;

/** Wide open and lively, with a light brow. */
const bright: Eyes = {
  front: {
    brow: ["..bbb.......bbb.."],
    open: [
      "..LLLL.....LLLL..",
      ".LLIIIL...LIIILL.",
      "LLwgiIi...giIiwLL",
      ".LwgpIi...gpIiwL.",
      "..wipii...ipiiw..",
      "..Wjjji...jjjiW..",
      "...lll.....lll...",
    ],
    shut: [
      ".................",
      ".................",
      ".................",
      ".................",
      ".L....L...L....L.",
      ".LLLLLL...LLLLLL.",
      "...ll.......ll...",
    ],
  },
  quarter: {
    brow: ["..bbb....bb..."],
    open: [
      "..LLLL...LLL..",
      ".LLIIIL.LIILL.",
      "LLwgiIi.giIwL.",
      ".LwgpIi.gpIw..",
      "..wipii.ipiw..",
      "..Wjjji.jjjW..",
      "...lll...ll...",
    ],
    shut: [
      "..............",
      "..............",
      "..............",
      "..............",
      ".L....L.L...L.",
      ".LLLLLL.LLLL..",
      "...ll....l....",
    ],
  },
  side: {
    brow: ["..bbb."],
    open: ["..LLLL", ".LLIII", "LLwgiI", ".LwgpI", "..wipi", "..Wjjj", "...ll."],
    shut: ["......", "......", "......", "......", ".L...L", ".LLLL.", "...l.."],
  },
};

/** Soft and low-lidded, the outer corners down and the brows raised in the middle. */
const kind: Eyes = {
  front: {
    brow: ["..bbbbb...bbbbb..", ".b.............b."],
    open: [
      ".................",
      "..rrrrr...rrrrr..",
      "..LLLLL...LLLLL..",
      ".LLIIIL...LIIILL.",
      "LLwgpIi...gpIiwLL",
      "..wIpjI...IpjIw..",
      "...lll.....lll...",
    ],
    shut: [
      ".................",
      "..rrrrr...rrrrr..",
      ".................",
      "...LLL.....LLL...",
      ".LL...L...L...LL.",
      "L...............L",
      ".................",
    ],
  },
  quarter: {
    brow: ["..bbbbb.bbbb..", ".b............"],
    open: [
      "..............",
      "..rrrrr.rrrr..",
      "..LLLLL.LLLL..",
      ".LLIIIL.LIILL.",
      "LLwgpIi.gpIw..",
      "..wIpjI.IpjW..",
      "...lll...ll...",
    ],
    shut: [
      "..............",
      "..rrrrr.rrrr..",
      "..............",
      "...LLL...LL...",
      ".LL...L.L..LL.",
      "L.............",
      "..............",
    ],
  },
  side: {
    brow: ["..bbbb", ".b...."],
    open: ["......", "..rrrr", "..LLLL", ".LLIII", "LLwgpI", "..wIpj", "...ll."],
    shut: ["......", "..rrrr", "......", "...LL.", ".LL..L", "L.....", "......"],
  },
};

/** Long and clear, swept up at the outer corner, under a fine arched brow. */
const proud: Eyes = {
  front: {
    brow: ["..bbbb.....bbbb..", ".b.............b."],
    open: [
      ".................",
      "LLLLLL.....LLLLLL",
      ".LLIIIL...LIIILL.",
      "..wgiIi...giIiw..",
      "..wgpIi...gpIiw..",
      "..Wijji...ijjiW..",
      "...lll.....lll...",
    ],
    shut: [
      ".................",
      ".................",
      ".................",
      "L...............L",
      ".L....L...L....L.",
      ".LLLLL.....LLLLL.",
      ".................",
    ],
  },
  quarter: {
    brow: ["..bbbb..bbbb..", ".b............"],
    open: [
      "..............",
      "LLLLLL..LLLLL.",
      ".LLIIIL.LIIL..",
      "..wgiIi.giIw..",
      "..wgpIi.gpIw..",
      "..Wijji.ijjW..",
      "...lll...ll...",
    ],
    shut: [
      "..............",
      "..............",
      "..............",
      "L...........L.",
      ".L....L.L..L..",
      ".LLLLL...LL...",
      "..............",
    ],
  },
  side: {
    brow: ["..bbbb", ".b...."],
    open: ["......", "LLLLL.", ".LLIII", "..wgiI", "..wgpI", "..Wijj", "...ll."],
    shut: ["......", "......", "......", "L.....", ".L...L", ".LLLL.", "......"],
  },
};

/** Narrow and steady under heavy brows drawn down in the middle, with lines under them. */
const gruff: Eyes = {
  front: {
    brow: [".BBBB.......BBBB.", ".bbbbbb...bbbbbb.", "....bbb...bbb...."],
    open: [
      ".................",
      ".................",
      ".LLLLLL...LLLLLL.",
      "LLwIIIL...LIIIwLL",
      "..wgpIi...gpIiw..",
      "...ljl.....ljl...",
      "..r...r...r...r..",
    ],
    shut: [
      ".................",
      ".................",
      ".................",
      ".................",
      "LL...LL...LL...LL",
      "..LLL.......LLL..",
      "..r...r...r...r..",
    ],
  },
  quarter: {
    brow: [".BBBB....BBB..", ".bbbbbb.bbbbb.", "....bbb.bb...."],
    open: [
      "..............",
      "..............",
      ".LLLLLL.LLLLL.",
      "LLwIIIL.LIIw..",
      "..wgpIi.gpIw..",
      "...ljl...jl...",
      "..r...r.r..r..",
    ],
    shut: [
      "..............",
      "..............",
      "..............",
      "..............",
      "LL...LL.L..LL.",
      "..LLL....LL...",
      "..r...r.r..r..",
    ],
  },
  side: {
    brow: [".BBBB.", ".bbbbb", "...bbb"],
    open: ["......", "......", ".LLLLL", "LLwIII", "..wgpI", "...lj.", "..r..."],
    shut: ["......", "......", "......", "......", "LL...L", "..LLL.", "..r..."],
  },
};

export const EYE_DRAWINGS = { bright, kind, proud, gruff } as const;
export type EyeKind = keyof typeof EYE_DRAWINGS;

/** The mouth under the nose, by how it's held. m its line, M its inside, r the shade under the lip. */
export const MOUTHS = {
  grin: { front: ["m...m", "mMMMm", ".mMm."], quarter: ["m..m", "mMMm", ".mm."], side: ["..m", "MMm", "mm."] },
  smile: { front: ["m....", ".mmmm", "..r.."], quarter: ["m...", ".mmm", ".r.."], side: ["m..", ".mm"] },
  soft: { front: ["m...m", ".mmm."], quarter: ["m..m", ".mm."], side: ["m..", ".mm"] },
  // In a beard: a dark line under the moustache.
  warm: { front: [".....", "b...b", ".bbb."], quarter: ["....", "b..b", ".bb."], side: ["...", "b..", ".bb"] },
  gruff: { front: [".....", ".bbb.", "b...b"], quarter: ["....", ".bb.", "b..b"], side: ["...", ".bb", "b.."] },
  firm: { front: [".mmm.", "m...m"], quarter: [".mm.", "m..m"], side: [".mm", "m.."] },
} as const satisfies Record<string, Record<FaceView, Grid>>;
export type MouthKind = keyof typeof MOUTHS;
