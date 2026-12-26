/**
 * The light on what's read over people's and monsters' heads: the "!", the crossed swords, the names and what they say.
 * They're read, not lit, so they take the same light day and night; but the exposure opens a long way by day
 * (mood/noon.ts), and drawn at full white they blew out: the "!"'s red went pink, and speech couldn't be read. So they
 * stop where a picture's light does.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Observer } from "@babylonjs/core/Misc/observable.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { spriteLightMost } from "../sky/spriteLight.js";
import type { OverworldScene } from "./scene.js";

export function holdMarks(
  scene: Scene, { alert, fighting, names }: Pick<OverworldScene["materials"], "alert" | "fighting" | "names">,
): void {
  holdMarkLight(scene, () => [alert, fighting, ...names.values()]);
}

/** Until what it returns is removed. */
export function holdMarkLight(scene: Scene, marks: () => StandardMaterial[]): Observer<Camera> {
  return scene.onBeforeCameraRenderObservable.add(() => {
    const light = spriteLightMost(scene.imageProcessingConfiguration.exposure);
    for (const mark of marks()) mark.emissiveColor.set(light, light, light);
  });
}
