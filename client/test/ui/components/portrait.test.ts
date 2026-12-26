import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BUST_PATH, BUST_VIEW, HEADROOM, NECK_GAP } from "../../../src/ui/components/anonymousBust.js";

const UI = fileURLToPath(new URL("../../../src/ui/", import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

// Bill's call: a profile picture is a default anonymous image, never a render of the avatar. A conversation shows who's
// in it, and the two screens where you choose how you look show you.
test("only a conversation, creation and the barber draw people's busts; the rest shows the anonymous picture", () => {
  const using = (what: RegExp) => files(UI).filter((path) => what.test(readFileSync(path, "utf8"))).map((path) => path.slice(UI.length));
  const drawing = ["components/Drawing.tsx", "components/YourPortrait.tsx"];
  assert.deepEqual(using(/gfx\/portraits\//).filter((path) => !path.startsWith("dialogue/")), drawing);
  assert.deepEqual(using(/import .*YourPortrait/), ["screens/barber/BarberScreen.tsx", "screens/creation/SoulFigure.tsx"]);
  assert.deepEqual(using(/import .*\/Drawing\.js/).filter((path) => !path.startsWith("dialogue/")), drawing.slice(1));
  assert.deepEqual(using(/drawPortrait|view="portrait"/), []);
});

test("the anonymous bust stays inside its square, with the head apart from the shoulders", () => {
  const numbers = BUST_PATH.match(/-?\d+(\.\d+)?/g)!.map(Number);
  assert.ok(numbers.length > 10);
  // Absolute coordinates only (the head's arcs are relative, but end where they start).
  for (const n of numbers) assert.ok(n >= -BUST_VIEW && n <= BUST_VIEW, `${n} out of the square`);
  assert.ok(NECK_GAP > 1 && NECK_GAP < 8, `neck gap ${NECK_GAP}`);
});

test("the head sits inside the medallion with room above it", () => {
  assert.ok(HEADROOM > 2, `headroom ${HEADROOM}`);
});
