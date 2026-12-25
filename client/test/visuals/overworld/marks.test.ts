import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FreeCamera, NullEngine, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { gradeUnder } from "../../../src/visuals/mood/noon.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { speechBubble } from "../../../src/visuals/overworld/bubble.js";
import { holdMarks } from "../../../src/visuals/overworld/marks.js";

/** The "!"'s red, as drawAlert paints it. */
const RED = [0xd2, 0x3a, 0x2c].map((c) => c / 255);

describe('the marks over heads (the "!", the crossed swords, names)', () => {
  test('stay under white and the "!" stays red, in any land by day or night', () => {
    const scene = new Scene(new NullEngine());
    new FreeCamera("camera", Vector3.Zero(), scene);
    const [alert, fighting, name] = ["alert", "fighting", "name"].map((n) => new StandardMaterial(n, scene));
    const names = new Map<string, StandardMaterial>();
    holdMarks(scene, { alert: alert!, fighting: fighting!, names });
    names.set("Rue", name!); // first met later on
    for (const mood of MOOD_NAMES) for (const altDeg of [-40, 0, 4, 12, 45]) {
      const { exposure } = gradeUnder(MOODS[mood], altDeg), at = `${mood} at ${altDeg}`;
      scene.imageProcessingConfiguration.exposure = exposure;
      scene.render();
      for (const { emissiveColor: light, name: mark } of [alert!, fighting!, name!]) {
        const white = light.r ** 2.2 * exposure;
        assert.ok(white > 0.8 && white < 1, `${mark}, ${at}: white is drawn at ${white}`);
        assert.ok(light.r === light.g && light.g === light.b, `${mark}, ${at}: takes no colour`);
      }
      const [r, g] = RED.map((c) => (c * alert!.emissiveColor.r) ** 2.2 * exposure);
      assert.ok(r! < 0.7 && g! < 0.1, `${at}: red is drawn at ${r}, ${g}`);
    }
    scene.dispose();
  });

  test("what someone says stays readable by day, and leaves nothing running once it's gone", () => {
    const engine = new NullEngine(), scene = new Scene(engine);
    new FreeCamera("camera", Vector3.Zero(), scene);
    const ctx = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 10 }) : () => {}), set: () => true });
    engine.createCanvas = (width, height) => ({ width, height, getContext: () => ctx }) as unknown as ReturnType<typeof engine.createCanvas>;
    const watching = scene.onBeforeCameraRenderObservable.observers.length;
    const bubble = speechBubble(scene, "Good day to you.");
    const { exposure } = gradeUnder(MOODS[MOOD_NAMES[0]!], 45);
    scene.imageProcessingConfiguration.exposure = exposure;
    scene.render();
    const white = (bubble.mesh.material as StandardMaterial).emissiveColor.r ** 2.2 * exposure;
    assert.ok(white > 0.8 && white < 1, `white is drawn at ${white}`);
    bubble.dispose();
    scene.render(); // a removed observer is dropped on the next turn
    return new Promise<void>((done) => setTimeout(() => {
      assert.equal(scene.onBeforeCameraRenderObservable.observers.length, watching);
      scene.dispose();
      done();
    }, 5));
  });
});
