/**
 * The light on the marks over people's and monsters' heads: the "!", the crossed swords and the names. They're read, not
 * lit, so they take the same light day and night; but the exposure opens a long way by day (mood/noon.ts), and drawn at
 * full white they blew out: the "!"'s red went pink and its paper bloomed. So they stop where a picture's light does.
 */
import type { Scene } from "@babylonjs/core/scene.js";
import { spriteLightMost } from "../sky/spriteLight.js";
import type { OverworldScene } from "./scene.js";

export function holdMarks(
  scene: Scene, { alert, fighting, names }: Pick<OverworldScene["materials"], "alert" | "fighting" | "names">,
): void {
  scene.onBeforeCameraRenderObservable.add(() => {
    const light = spriteLightMost(scene.imageProcessingConfiguration.exposure);
    for (const mark of [alert, fighting, ...names.values()]) mark.emissiveColor.set(light, light, light);
  });
}
