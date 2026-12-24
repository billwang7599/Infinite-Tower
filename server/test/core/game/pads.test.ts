import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { headingToward, INTERACT_RANGE_M } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { newPlayer } from "../../../src/core/content/player.js";
import { OverworldPos, SummoningPad } from "../../../src/core/overworld/components.js";
import { INTERACT_LAG_SLACK_M } from "../../../src/core/overworld/interact.js";
import { Overworld } from "../../../src/core/overworld/overworld.js";
import { getRegion, START_REGION, WORLD } from "../../../src/core/world/index.js";
import { arriveIn, dieIn, startSession } from "./helpers.js";

before(() => initPhysics());

const FIELD = getRegion("grass-field");
const padsOn = (overworld: Overworld) => [...overworld.world.query(SummoningPad, OverworldPos)]
  .map(([, pad, pos]) => ({ region: pad.region, x: pos.x, z: pos.z }));

function onFieldPad(saved = {}) {
  const started = startSession({ cheats: true, saved: { pad: START_REGION, ...saved } });
  started.session.overworld.place(started.session.me, FIELD.spawn);
  return started;
}

describe("summoning pads", () => {
  test("every region whose spawn is a pad has one, there, and the Market Ward has none", () => {
    const want = WORLD.regions.filter((r) => r.hasPad).map((r) => ({ region: r.id, ...r.spawn }));
    assert.deepEqual(padsOn(new Overworld(WORLD)), want);
    assert.ok(!want.some((p) => p.region === "market-ward"));
    assert.ok(want.length >= 5);
  });

  test("you log in on your pad, and wake on it after dying, facing out over its view, which the client is sent", () => {
    for (const { id, spawn, view } of WORLD.regions.filter((r) => r.hasPad)) {
      const { session, link } = startSession({ cheats: true, saved: { pad: id } });
      assert.equal(session.overworld.playerData(session.me).heading, headingToward(view), id);
      assert.equal(link.last("world").world.pads.find((p) => p.x === spawn.x && p.z === spawn.z)?.view, view, id);
    }
    const { session } = startSession({ cheats: true, saved: { pad: START_REGION } });
    session.overworld.playerData(session.me).heading = "west";
    dieIn(session);
    session.leaveBattle();
    assert.equal(session.overworld.playerData(session.me).heading, headingToward(getRegion(START_REGION).view));
  });

  test("a new player's first sight is down the carpet to the gate, not the wall behind the platform", () => {
    assert.equal(headingToward(getRegion(START_REGION).view), "south");
  });

  test("a new player is bound to Highmere's platform", () => {
    assert.equal(newPlayer().pad, START_REGION);
  });

  test("Interact on one binds you to it, says so and saves it", () => {
    const { session, link, saves } = onFieldPad();
    session.bindPad();
    assert.deepEqual(link.last("padBound"), { t: "padBound", already: false });
    assert.equal(saves.at(-1)?.pad, "grass-field");
  });

  test("on the pad you're bound to, it only says so", () => {
    const { session, link, saves } = onFieldPad({ pad: "grass-field" });
    const saved = saves.length;
    session.bindPad();
    assert.deepEqual(link.last("padBound"), { t: "padBound", already: true });
    assert.equal(saves.length, saved);
  });

  test("works from its reach, facing it, and not from further or facing away", () => {
    const far = INTERACT_RANGE_M + INTERACT_LAG_SLACK_M;
    const { session, link } = onFieldPad();
    session.overworld.place(session.me, { x: FIELD.spawn.x, z: FIELD.spawn.z - far - 0.1 });
    session.overworld.playerData(session.me).heading = "north";
    session.bindPad();
    assert.equal(link.all("padBound").length, 0);
    session.overworld.place(session.me, { x: FIELD.spawn.x, z: FIELD.spawn.z - far + 0.1 });
    session.overworld.playerData(session.me).heading = "south";
    session.bindPad();
    assert.equal(link.all("padBound").length, 0);
    session.overworld.playerData(session.me).heading = "north";
    session.bindPad();
    assert.equal(link.last("padBound").already, false);
  });

  test("does nothing in a fight", () => {
    const { session, link } = onFieldPad();
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    session.bindPad();
    assert.equal(link.all("padBound").length, 0);
  });

  test("logging in wakes you on your pad", () => {
    const { session, saves } = onFieldPad();
    session.bindPad();
    arriveIn(session, "mistwood");
    session.disconnect();
    const { link } = startSession({ saved: saves.at(-1)! });
    assert.deepEqual(link.last("world").me, FIELD.spawn);
  });

  test("a pad that's gone, or a region with none, wakes you on Highmere's platform", () => {
    for (const pad of ["market-ward", "nowhere"]) {
      const { link } = startSession({ saved: { pad } });
      assert.deepEqual(link.last("world").me, getRegion(START_REGION).spawn, pad);
    }
  });

  test("dying elsewhere wakes you on your pad", () => {
    const { session, link, saves } = onFieldPad();
    session.bindPad();
    arriveIn(session, "mistwood");
    dieIn(session);
    assert.deepEqual(link.last("battleResult").me, FIELD.spawn);
    assert.equal(saves.at(-1)?.pad, "grass-field");
    session.leaveBattle();
    assert.equal(session.region, "grass-field");
    assert.deepEqual(session.overworld.playerPos(session.me), FIELD.spawn);
  });

  test("dying near your pad puts you back on it at once", () => {
    const { session } = onFieldPad({ pad: "grass-field" });
    session.overworld.place(session.me, { x: FIELD.spawn.x + 5, z: FIELD.spawn.z });
    dieIn(session);
    assert.equal(session.region, "grass-field");
    assert.deepEqual(session.overworld.playerPos(session.me), FIELD.spawn);
  });
});
