import type { Patch } from "./world.js";

export const ROADS: Patch[] = [
  // Highmere's South Gate down into the Waking Hollow's north-west corner.
  { rect: { x: -65, z: 5, w: 4, h: 17 }, char: ":" },
  // The Grass Field's old north-west way out runs into the quarry's rock: closed.
  { rect: { x: -27, z: 20, w: 3, h: 2 }, char: "T" },
  // Out of the Hollow's south edge into the Fallow Orchard.
  { rect: { x: -50, z: -20, w: 3, h: 4 }, char: ":" },
  // The Grass Field's river runs on into the Long Mere, and a track beside it.
  { rect: { x: -2, z: -22, w: 2, h: 2 }, char: "~" },
  { rect: { x: 2, z: -22, w: 2, h: 2 }, char: ":" },
  // The gap in the Mistwood's south trees Rook went through: Loomsend. No road, only grass, as Bryn says.
  { rect: { x: 75, z: -21, w: 2, h: 5 }, char: "." },
  // A cut in the Old Quarry's east wall, up onto the Cairn Moor.
  { rect: { x: 18, z: 36, w: 2, h: 2 }, char: "." },
  // Behind the Mistwood's north-east ruin, up to the moor.
  { rect: { x: 73, z: 17, w: 2, h: 5 }, char: ":" },
];
