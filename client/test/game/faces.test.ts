import assert from "node:assert/strict";
import { test } from "node:test";
import type { NpcId, PlacedNpc } from "@infinite-tower/shared";
import { FACE_WAIT_MS, Faces, NEAR_TILES } from "../../src/game/faces.js";

const who = (npc: NpcId, x: number): PlacedNpc => ({ npc, at: { x, z: 0 } } as PlacedNpc);
const ME = { x: 0, z: 0 };
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

function faces() {
  const asked: string[] = [], answers: { ok: (face: string) => void; fail: () => void }[] = [];
  const all = new Faces<string>((url) => {
    asked.push(url);
    return new Promise((ok, no) => answers.push({ ok, fail: () => no(new Error("no")) }));
  });
  return { all, asked, answers };
}

test("only who you're near is loaded, and once", async () => {
  const { all, asked, answers } = faces(), npcs = [who("cook", 3), who("bram", NEAR_TILES + 1)];
  all.near(npcs, ME);
  all.near(npcs, ME);
  assert.deepEqual(asked, ["/portraits/wenna.png"]);
  assert.equal(all.get("cook"), null);
  answers[0]!.ok("wenna");
  await settle();
  all.near(npcs, ME);
  assert.equal(all.get("cook"), "wenna");
  assert.equal(asked.length, 1);
});

test("a talk waits for a picture on its way, without asking twice", async () => {
  const { all, asked, answers } = faces();
  all.near([who("cook", 3)], ME);
  const face = all.wait("cook");
  answers[0]!.ok("wenna");
  assert.equal(await face, "wenna");
  assert.equal(asked.length, 1);
});

test("it waits only so long", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { all } = faces(), face = all.wait("cook");
  t.mock.timers.tick(FACE_WAIT_MS);
  assert.equal(await face, null);
});

test("one that fails isn't asked for again by being near, only by talking to them", async () => {
  const { all, asked, answers } = faces(), npcs = [who("cook", 3)];
  all.near(npcs, ME);
  answers[0]!.fail();
  await settle();
  all.near(npcs, ME);
  assert.equal(asked.length, 1);
  const face = all.wait("cook");
  answers[1]!.ok("wenna");
  assert.equal(await face, "wenna");
});
