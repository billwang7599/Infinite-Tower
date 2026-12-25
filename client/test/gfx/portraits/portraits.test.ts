import assert from "node:assert/strict";
import { test } from "node:test";
import { bram } from "../../../src/gfx/portraits/busts/bram.js";
import { herald } from "../../../src/gfx/portraits/busts/herald.js";
import { hollis } from "../../../src/gfx/portraits/busts/hollis.js";
import { ilse } from "../../../src/gfx/portraits/busts/ilse.js";
import { maren } from "../../../src/gfx/portraits/busts/maren.js";
import { player, type PlayerHead } from "../../../src/gfx/portraits/busts/player.js";
import { PLAYER_CUTS } from "../../../src/gfx/portraits/busts/player-cuts.js";
import { PLAYER_HAIRS } from "../../../src/gfx/portraits/busts/player-hair.js";
import { PLAYER_HEADS } from "../../../src/gfx/portraits/busts/player-heads.js";
import { Canvas } from "../../../src/gfx/portraits/canvas.js";

test("a filled shape covers the pixels whose middles are inside it", () => {
  const c = new Canvas(4, 4);
  c.fill("1,1! 3,1! 3,3! 1,3!", "#ffffff");
  assert.deepEqual(c.pixels.flatMap((p, i) => (p ? [i] : [])), [5, 6, 9, 10]);
});

test("a line is one pixel wide, with no doubled corners", () => {
  const c = new Canvas(5, 5);
  c.line("0.5,0.5 4.5,4.5", "#ffffff");
  assert.deepEqual(c.pixels.flatMap((p, i) => (p ? [i] : [])), [0, 6, 12, 18, 24]);
});

test("an outline marks only where a shape meets nothing", () => {
  const c = new Canvas(4, 1);
  c.fill("0,0! 4,0! 4,1! 0,1!", "#111111");
  c.pixels[3] = null;
  c.rim(new Uint8Array([1, 1, 1, 0]), "#ffffff");
  assert.deepEqual(c.pixels, ["#111111", "#111111", "#ffffff", null]);
});

test("a bad point or an unknown colour is told, not drawn", () => {
  const c = new Canvas(2, 2);
  assert.throws(() => c.fill("1,1 x", "#ffffff"), /Bad point/);
  assert.throws(() => c.stamp(0, 0, ["z"], {}), /No colour/);
});

const HEADS = Object.keys({ ...PLAYER_HEADS, ...PLAYER_HAIRS, ...PLAYER_CUTS }) as Exclude<PlayerHead, "now">[];
const playerHeads = Object.fromEntries(HEADS.map((head) => [`player (${head})`, () => player(head)]));

test("the player keeps his first head until another is picked", () => {
  assert.deepEqual(player().pixels, player("now").pixels);
  for (const head of HEADS) assert.notDeepEqual(player(head).pixels, player().pixels);
});

test("the haircuts to choose between are drawn on one and the same chin", () => {
  // Below the locks: the chin and the throat, clear of the hair and the nape.
  const chin = (head: PlayerHead) => player(head).pixels.filter((_, i) => i % 72 >= 22 && i % 72 < 38 && i >= 39 * 72 && i < 50 * 72);
  const cuts = Object.keys(PLAYER_CUTS) as (keyof typeof PLAYER_CUTS)[];
  for (const cut of cuts) assert.deepEqual(chin(cut), chin(cuts[0]!));
  assert.notDeepEqual(chin(cuts[0]!), chin("short"));
});

for (const [name, draw] of Object.entries({ player: () => player(), ...playerHeads, hollis, herald, bram, maren, ilse })) {
  test(`${name}'s bust is one size, in solid colours, and stands on the bottom edge`, () => {
    const c = draw();
    assert.deepEqual([c.width, c.height], [72, 72]);
    assert.ok(c.pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)));
    assert.ok(c.pixels.slice(71 * 72).filter(Boolean).length > 50);
    assert.ok(c.pixels.slice(0, 72).every((p) => p === null), "headroom above the hair");
  });
}
