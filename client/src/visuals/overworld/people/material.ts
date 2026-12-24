/**
 * What people's sheets are drawn with: unlit like every overworld picture, but its pixels stay square and even however
 * near or far they are, and each pixel turned to the light is a step lighter, each turned away a step darker.
 */
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Sheet } from "../../../gfx/people/sheet.js";

/** Each person's light, as their picture is turned: right, up, toward us. */
const lightOf = new WeakMap<AbstractMesh, Vector3>();
export const lightPerson = (mesh: AbstractMesh, way: Vector3): void => void lightOf.set(mesh, way);

const PIXEL_UV = `vec2 personSize = vec2(textureSize(diffuseSampler, 0));
vec2 personAt = vDiffuseUV * personSize;
vec2 personWide = max(fwidth(personAt), vec2(1e-4));
// Within a pixel its one colour; only over the last screen pixel before the line between two does one give way to the
// next. Drawn smaller than it is, the sheet's own smaller copies do the work.
vec2 personLine = floor(personAt + 0.5);
vec2 personNear = (personLine + clamp((personAt - personLine) / personWide, -0.5, 0.5)) / personSize;
vec2 personUV = mix(personNear, vDiffuseUV, step(1.0, max(personWide.x, personWide.y)));
baseColor = textureGrad(diffuseSampler, personUV, dFdx(vDiffuseUV), dFdy(vDiffuseUV));`;

const LIGHT = `{
  vec2 personFace = (texture2D(personFacing, vDiffuseUV).rg * 255.0 - 128.0) / 127.0;
  vec3 personOut = vec3(personFace, sqrt(max(0.0, 1.0 - dot(personFace, personFace))));
  float personLit = dot(personOut, personLight);
  // Two clean steps: into the light, and out of it. Cloth, steel and hair go cooler there; what's warm, skin above all,
  // stays warm, or a shaded face turns grey.
  float personWarm = smoothstep(0.0, 0.13, (baseColor.r - baseColor.b) / max(baseColor.r, 0.01));
  vec3 personShade = mix(vec3(0.8, 0.77, 0.86), vec3(0.93, 0.76, 0.72), personWarm);
  baseColor.rgb *= personLit > PERSON_LIT ? vec3(1.12, 1.1, 1.05) : (personLit < PERSON_SHADE ? personShade : vec3(1.0));
}`.replace("PERSON_LIT", "0.34").replace("PERSON_SHADE", "-0.12");

class PersonPlugin extends MaterialPluginBase {
  facing: RawTexture | null = null;

  constructor(material: Material) {
    super(material, "Person", 130, { PERSON: true }, true, false);
    // Asked before turning on, or Babylon never binds a mesh's own light (holePlugin.ts).
    this.registerForExtraEvents = true;
    this._enable(true);
  }

  override getClassName(): string { return "PersonPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override prepareDefines(defines: MaterialDefines): void { defines["PERSON"] = true; }

  override getSamplers(samplers: string[]): void { samplers.push("personFacing"); }

  override getUniforms() {
    return { ubo: [{ name: "personLight", size: 3, type: "vec3" }], fragment: "uniform vec3 personLight;" };
  }

  override isReadyForSubMesh(): boolean { return !this.facing || this.facing.isReady(); }

  override hardBindForSubMesh(ubo: UniformBuffer, _scene: unknown, _engine: unknown, subMesh: SubMesh): void {
    const way = lightOf.get(subMesh.getMesh());
    ubo.updateFloat3("personLight", way?.x ?? 0, way?.y ?? 0, way?.z ?? 0);
    ubo.setTexture("personFacing", this.facing);
  }

  override dispose(): void { this.facing?.dispose(); }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? {
      CUSTOM_FRAGMENT_DEFINITIONS: "uniform sampler2D personFacing;",
      "!baseColor=TEXRD\\(diffuseSampler,vDiffuseUV\\+uvOffset\\);": PIXEL_UV,
      "!baseColor=texture2D\\(diffuseSampler,vDiffuseUV\\+uvOffset\\);": PIXEL_UV,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: LIGHT,
    } : null;
  }
}

export function personMaterial(scene: Scene, name: string, { plan, rgba, facing }: Sheet): StandardMaterial {
  const { width, height } = plan;
  const colours = RawTexture.CreateRGBATexture(rgba, width, height, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  const ways = new RawTexture(facing, width, height, Constants.TEXTUREFORMAT_RG, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
  for (const t of [colours, ways]) t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
  colours.hasAlpha = true;
  const m = new StandardMaterial(name, scene);
  new PersonPlugin(m).facing = ways;
  m.diffuseTexture = colours;
  m.disableLighting = true;
  m.emissiveColor = Color3.White();
  m.specularColor = Color3.Black();
  m.backFaceCulling = false;
  m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = Material.MATERIAL_ALPHATEST;
  m.alphaCutOff = 0.5;
  return m;
}
