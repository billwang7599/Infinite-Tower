import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isSolid, tileAt, type EnemyId, type TileKind } from "@infinite-tower/shared";
import { getRegion, START_REGION, WORLD } from "../../../../src/core/world/index.js";

const { layout } = WORLD;
type Box = readonly [x: number, z: number, w: number, h: number];

function* tilesIn([x, z, w, h]: Box) {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) yield { x: x + i + 0.5, z: z + j + 0.5 };
}
const kindsIn = (box: Box) => new Set([...tilesIn(box)].map((t) => tileAt(layout, t.x, t.z)));
const key = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`;

/** Every tile a walker gets to from Highmere's platform, by whatever `open` lets through. */
function walk(open: (x: number, z: number) => boolean, from = getRegion(START_REGION).spawn, within = Infinity): Set<string> {
  const seen = new Set([key(from.x, from.z)]), todo = [[Math.floor(from.x) + 0.5, Math.floor(from.z) + 0.5, 0]];
  for (const [x, z, d] of todo as [number, number, number][]) {
    if (d >= within) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const k = key(x + dx, z + dz);
      if (seen.has(k) || !open(x + dx, z + dz)) continue;
      seen.add(k);
      todo.push([x + dx, z + dz, d + 1]);
    }
  }
  return seen;
}
const reached = walk((x, z) => !isSolid(layout, x, z));

/** World tiles: a spot to stand, and what's to be seen within a few tiles of it. */
const FINDS: Record<string, { stand: readonly [number, number]; see: readonly TileKind[] }> = {
  "the Field's broken cart and burnt camp": { stand: [-23.5, 17.5], see: ["cart", "crane", "rock"] },
  "the Field's watch post": { stand: [24.5, 9.5], see: ["castleWall", "ruinWall"] },
  "the Field's ferry landing": { stand: [21, -20.5], see: ["water", "fence"] },
  "the Mistwood's leaning stone": { stand: [39.5, 13.5], see: ["rock", "flowers"] },
  "the Mistwood's woodcutters' yard": { stand: [44.5, 12.5], see: ["crane", "fence", "cart"] },
  "the Mistwood's ring of stones": { stand: [40.5, -14.5], see: ["rock", "path"] },
  "the Mistwood's broken arch": { stand: [60.5, -16.5], see: ["ruinWall"] },
  "the Mistwood's stone cart": { stand: [76.5, -6.5], see: ["cart", "ruinWall"] },
};

describe("the old lands' tracks and corners", () => {
  for (const [name, { stand: [x, z], see }] of Object.entries(FINDS)) {
    test(`${name} can be walked up to`, () => {
      assert.ok(reached.has(key(x, z)));
      const near = kindsIn([Math.floor(x) - 4, Math.floor(z) - 4, 9, 9]);
      for (const kind of see) assert.ok(near.has(kind), kind);
    });
  }

  test("the watch post and the ferry landing lie at the end of a track from the Field's crossroads", () => {
    const track = walk((x, z) => ["path", "bridge", "ruinFloor"].includes(tileAt(layout, x, z)!), { x: 22.5, z: -1.5 });
    assert.ok(track.has(key(24.5, 8.5)));
    const southTrack = walk((x, z) => ["path", "bridge", "ruinFloor"].includes(tileAt(layout, x, z)!), { x: -11.5, z: -17.5 });
    assert.ok(southTrack.has(key(20.5, -20.5)));
  });

  test("the ferry landing is no way out: only water lies past its planks", () => {
    assert.deepEqual([...kindsIn([20, -22, 2, 1])], ["water"]);
  });
});

test("the Old Quarry's pit is reached from the cranes' ledge too, not only round by its gates", () => {
  const near = walk((x, z) => !isSolid(layout, x, z), { x: -4.5, z: 53.5 }, 8);
  assert.ok(near.has(key(-4.5, 50.5)));
});

describe("what the quests and the start lean on", () => {
  const spawnsOf = (id: string) => getRegion(id).spawns.map((s) => s.enemy);

  test("every beast that stood in the old lands still does, and at most one more", () => {
    const before: Record<string, EnemyId[]> = {
      "waking-hollow": ["wild-boar", "wild-boar"],
      "grass-field": ["wild-boar", "kobold-swordsman", "kobold-greatsword", "kobold-shieldbearer", "goblin-warlock", "grey-wolf"],
      mistwood: ["wild-boar", "wild-boar", "kobold-swordsman", "kobold-shieldbearer", "goblin-warlock", "grey-wolf", "bog-lurker", "bog-lurker"],
      "old-quarry": ["kobold-swordsman", "kobold-swordsman", "kobold-greatsword", "goblin-warlock", "goblin-warlock", "kobold-swordsman", "kobold-shieldbearer"],
    };
    for (const [id, was] of Object.entries(before)) {
      assert.deepEqual(spawnsOf(id).slice(0, was.length), was, id);
      assert.ok(spawnsOf(id).length <= was.length + 1, id);
    }
  });

  test("the new wolf keeps well away from every pad and campfire", () => {
    const wolf = getRegion("mistwood").spawns.at(-1)!;
    for (const at of [...layout.campfires, ...WORLD.regions.filter((r) => r.hasPad).map((r) => r.spawn)]) for (const s of [wolf.at, wolf.away]) {
      assert.ok(Math.hypot(s.x - at.x, s.z - at.z) > 8, `${at.x}, ${at.z}`);
    }
  });
});
