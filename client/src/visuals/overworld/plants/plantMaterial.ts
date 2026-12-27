import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { bladeFrame } from "../bladeMaterial.js";
import { WIND, WIND_GLSL } from "../wind.js";
import { BEND_KIND } from "./form.js";

/** The instance kind holding each plant's ground colour, and how far off it's last seen (tiles). */
export const LAND_KIND = "plantLand";

/** How far a full gust leans a plant, as a share of its height, and its flutter's share of that. */
const LEAN = { gust: 0.5, flutter: 0.16 };
/** A gust's crest lights the tips it bends, so it's seen crossing a field. */
const CREST = 0.2;
/** Light through leaves: a little all round, more looking toward the sun. Short of a glare over a whole meadow. */
const GLOW = { wrap: 0.1, toward: 0.95, sharpness: 5 };
/**
 * With distance: what's left as others thin out grows wider (`widen` a tile), never much thinner on the screen than
 * a pixel (`finest`, a tile), and from `calmFrom` to `calmTo` (shares of the furthest) a lawn's dark feet and bright tips settle to the
 * ground's own colour, so nothing shimmers and nothing is seen to end.
 */
const FAR = { widen: 0.05, finest: 0.0006, calmFrom: 0.3, calmTo: 0.95, shrinkFrom: 0.78 };
/** A walker's grass parts and lies down within bladeMaterial.ts's radius, seen only this near. */
const PRESS = { away: 0.75, down: 0.72, nearTiles: 26 };

const f = (x: number) => x.toFixed(4);

const UNIFORMS = `uniform vec4 plantClock;
uniform vec4 plantEye;
uniform vec4 plantSun;
uniform vec4 plantSunLight;
uniform mat4 plantPushA;
uniform mat4 plantPushB;`;

const VERTEX_DEFS = `attribute vec4 ${BEND_KIND};
attribute vec4 ${LAND_KIND};
varying vec3 vPlantColour;
varying vec2 vPlantUp;
${WIND_GLSL}`;

const BEND = `{
  vec3 plantFoot = finalWorld[3].xyz;
  float plantAway = distance(plantFoot, plantEye.xyz), plantDist = plantAway * plantClock.y, plantTall = length(finalWorld[1].xyz), plantUp = plantBend.z;
  float plantGrow = 1.0 - smoothstep(plantLand.w * ${f(FAR.shrinkFrom)}, plantLand.w, plantDist);
  // Wider with distance, and never edge-on to nothing.
  vec3 plantOff = mat3(finalWorld) * vec3(plantBend.x, 0.0, plantBend.y);
  float plantHalf = length(plantOff);
  if (plantHalf > 0.0001) {
    vec2 plantLook = normalize(plantFoot.xz - plantEye.xz + vec2(0.0001)), plantRight = vec2(plantLook.y, -plantLook.x);
    float plantFaces = dot(plantOff.xz / plantHalf, plantRight);
    worldPos.xz += plantOff.xz * plantDist * ${f(FAR.widen)}
      + plantRight * (plantFaces < 0.0 ? -1.0 : 1.0) * plantHalf * (1.0 - abs(plantFaces)) * (0.45 + plantDist * ${f(FAR.widen)})
      + plantOff.xz / plantHalf * max(0.0, plantAway * ${f(FAR.finest)} - plantHalf);
  }
  vec2 plantWind = windAt(plantFoot.xz, plantClock.x), plantWay = vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)});
  // Drawn at its own height, a form is squashed: undone for its normals, or every blade would be lit from the side.
  #ifdef NORMAL
  vNormalW = normalize(mat3(finalWorld) * (normal / vec3(length(finalWorld[0].xyz), plantTall, length(finalWorld[2].xyz))));
  #endif
  float plantFlex = plantBend.w * plantTall;
  vec2 plantLean = (plantWay * plantWind.x * ${f(LEAN.gust)} + vec2(-plantWay.y, plantWay.x) * plantWind.y * ${f(LEAN.flutter)}) * plantFlex;
  float plantPress = 0.0;
  if (plantDist < ${f(PRESS.nearTiles)}) {
    vec2 plantPush = vec2(0.0);
    for (int i = 0; i < 4; i++) {
      for (int k = 0; k < 2; k++) {
        vec4 p = k == 0 ? plantPushA[i] : plantPushB[i];
        vec2 d = worldPos.xz - p.xy;
        float dist = length(d), near = (1.0 - smoothstep(p.z * 0.35, p.z, dist)) * step(0.001, p.z);
        plantPush += d / max(dist, 0.001) * near;
        plantPress = max(plantPress, near);
      }
    }
    plantLean += plantPush * plantFlex * ${f(PRESS.away)};
  }
  worldPos.xz += plantLean;
  float plantHigh = worldPos.y - plantFoot.y;
  plantHigh -= dot(plantLean, plantLean) / max(plantHigh, 0.02) * 0.5 * step(0.0001, plantFlex);
  plantHigh = max(plantHigh * (1.0 - ${f(PRESS.down)} * plantPress), 0.004 * plantUp);
  worldPos.y = plantFoot.y + plantHigh * plantGrow;
  worldPos.xz = mix(plantFoot.xz, worldPos.xz, 0.4 + 0.6 * plantGrow);
  vec4 plantPaint = vec4(0.5, 0.5, 0.5, 1.0);
  #ifdef VERTEXCOLOR
  plantPaint = color;
  #endif
  vec3 plantOwn = mix(plantPaint.rgb, plantLand.rgb * plantPaint.rgb * 2.0, plantPaint.a);
  float plantCalm = smoothstep(${f(FAR.calmFrom)}, ${f(FAR.calmTo)}, plantDist / plantEye.w) * plantPaint.a;
  vPlantColour = mix(plantOwn * (1.0 + ${f(CREST)} * (plantWind.x - ${f(WIND.calm)}) * plantUp), plantLand.rgb, plantCalm);
  vPlantUp = vec2(plantUp * plantUp, plantCalm);
}`;

const GLOW_GLSL = `{
  float plantThrough = pow(max(dot(normalize(vPositionW - plantEye.xyz), plantSun.xyz), 0.0), ${f(GLOW.sharpness)});
  color.rgb += baseColor.rgb * diffuseBase * (${f(GLOW.wrap)} + ${f(GLOW.toward)} * plantThrough) * vPlantUp.x * (1.0 - 0.7 * vPlantUp.y);
}`;

class PlantPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    // PLUGIN_BLADES: the air's fog holds what shines through them short of the bloom (post/airFog.ts).
    super(material, "Plants", 210, { PLUGIN_BLADES: true, PLUGIN_PLANTS: true }, true, true);
  }

  override getClassName(): string {
    return "PlantPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(BEND_KIND, LAND_KIND);
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "plantClock", size: 4, type: "vec4" }, { name: "plantEye", size: 4, type: "vec4" },
        { name: "plantSun", size: 4, type: "vec4" }, { name: "plantSunLight", size: 4, type: "vec4" },
        { name: "plantPushA", size: 16, type: "mat4" }, { name: "plantPushB", size: 16, type: "mat4" },
      ],
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { eye, toSun, sunLight, time, fadeTiles, land } = bladeFrame;
    ubo.updateFloat4("plantClock", time, Math.hypot(land.cos, land.sin), 0, 0);
    ubo.updateFloat4("plantEye", eye[0], eye[1], eye[2], fadeTiles);
    ubo.updateFloat4("plantSun", toSun[0], toSun[1], toSun[2], 0);
    ubo.updateFloat4("plantSunLight", sunLight[0], sunLight[1], sunLight[2], 0);
    ubo.updateMatrix("plantPushA", bladeFrame.pushA);
    ubo.updateMatrix("plantPushB", bladeFrame.pushB);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFS, CUSTOM_VERTEX_UPDATE_WORLDPOS: BEND };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: "varying vec3 vPlantColour;\nvarying vec2 vPlantUp;",
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: "baseColor.rgb = vPlantColour;",
      CUSTOM_FRAGMENT_BEFORE_FOG: GLOW_GLSL,
    };
  }
}

const made = new WeakMap<Scene, StandardMaterial>();

/** Every ground plant's one material in a scene: all that differs is in their vertices, so there's one shader to build. */
export function plantMaterial(scene: Scene): StandardMaterial {
  let m = made.get(scene);
  if (!m || !scene.materials.includes(m)) {
    m = new StandardMaterial("plants", scene);
    m.backFaceCulling = false;
    m.specularColor = Color3.Black();
    m.diffuseColor = Color3.White();
    new PlantPlugin(m);
    made.set(scene, m);
  }
  return m;
}
