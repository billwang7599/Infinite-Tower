import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { AirState } from "../post/airFog.js";
import type { BakedClouds } from "./clouds.js";
import { farGround, type FarGround } from "./farGround.js";
import { RICH_DOME_FRAGMENT, RICH_DOME_VERTEX } from "./domeShader.js";

export interface DomeColors { horizon: Color3; zenith: Color3; toSun: Vec3; glow: Color3; night: number }

/** The baked clouds and how to colour them. */
export interface DomeClouds { baked: BakedClouds; light: Color3; shade: Color3; toLight: Vector3; baseM: number }

/** What only the rich dome draws: the moon, the discs' strength, the stars' turn, and the cloud pass's picture. */
export interface DomeExtras {
  toMoon: Vec3;
  sunDisc: number;
  moonDisc: number;
  timeSec: number;
  starTurn: Matrix;
  clouds: DomeClouds | null;
  cloudMap: BaseTexture;
  air: AirState | undefined;
}

// Inside the overworld camera's far plane (120 m); the shader puts it at the far plane anyway.
const RADIUS_M = 100;

Effect.ShadersStore["skyDomeVertexShader"] = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
void main(void) {
  vDir = position;
  gl_Position = (viewProjection * world * vec4(position, 1.0)).xyww;
}`;

// Below the horizon it's the fog's colour, so the far fogged ground meets it with no seam. The haze lives here alone.
Effect.ShadersStore["skyDomeFragmentShader"] = `
precision highp float;
varying vec3 vDir;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 toSun;
uniform vec3 glow;
uniform float night;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void main(void) {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(horizon, zenith, sqrt(up));
  float s = max(dot(d, toSun), 0.0);
  float haze = (0.05 + 0.5 * s * s * s) * (1.0 - up) * (1.0 - up);
  c += glow * (haze + 0.3 * s * s * s + 0.4 * pow(s, 64.0) + 0.8 * pow(s, 1500.0)) * smoothstep(0.0, 0.04, d.y);
  float star = step(0.9975, hash(floor(d * 220.0))) * hash(floor(d * 220.0) + 7.0);
  c += vec3(0.9, 0.95, 1.1) * star * night * smoothstep(0.05, 0.3, d.y);
  gl_FragColor = vec4(c, 1.0);
}`;

Effect.ShadersStore["skyDomeRichVertexShader"] = RICH_DOME_VERTEX;
Effect.ShadersStore["skyDomeRichFragmentShader"] = RICH_DOME_FRAGMENT;

export interface Dome {
  paint(colors: DomeColors, extras?: DomeExtras): void;
  dispose(): void;
}

/** `rich`: the medium-and-up sky (domeShader.ts); else today's plain one, as cheap as it was. */
export function createDome(scene: Scene, rich: boolean): Dome {
  const dome = MeshBuilder.CreateSphere("sky-dome", { diameter: RADIUS_M * 2, segments: 16 }, scene);
  const m = rich
    ? new ShaderMaterial("sky-dome", scene, "skyDomeRich", {
      attributes: ["position"], samplers: ["cloudsWere", "cloudsAre", "cloudMap"],
      uniforms: ["world", "viewProjection", "horizon", "zenith", "toSun", "glow", "toMoon", "bodies", "time", "starTurn",
        "airToSun", "airSunLight", "airFar", "airShare",
        "cloudShift", "cloudBlend", "cloudLight", "cloudShade", "toCloudLight", "cloudBaseM"],
    })
    : new ShaderMaterial("sky-dome", scene, "skyDome", {
      attributes: ["position"], uniforms: ["world", "viewProjection", "horizon", "zenith", "toSun", "glow", "night"],
    });
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  m.depthFunction = Constants.LEQUAL;
  dome.material = m;
  dome.infiniteDistance = true;
  dome.isPickable = false;
  const sun = new Vector3(), moon = new Vector3(), bodies = new Vector4();
  const airToSun = new Vector4(), airSunLight = new Vector4(), airFar = new Color3(), airShare = new Vector2();
  const none4 = new Vector4(), none2 = new Vector2(), black = new Color3();
  const far: FarGround = { haze: 0, fog: 0, sun: 0, beams: 0 };
  return {
    paint({ horizon, zenith, toSun, glow, night }, extras) {
      m.setColor3("horizon", horizon);
      m.setColor3("zenith", zenith);
      m.setVector3("toSun", sun.set(toSun.x, toSun.y, toSun.z));
      m.setColor3("glow", glow);
      if (!rich || !extras) return m.setFloat("night", night) as unknown as void;
      const { toMoon, clouds } = extras;
      m.setVector3("toMoon", moon.set(toMoon.x, toMoon.y, toMoon.z));
      m.setVector4("bodies", bodies.set(extras.sunDisc, extras.moonDisc, night, clouds ? 1 : 0));
      m.setFloat("time", extras.timeSec);
      m.setMatrix("starTurn", extras.starTurn);
      const air = extras.air;
      if (air) {
        airToSun.set(air.toLight.x, air.toLight.y, air.toLight.z, air.strength);
        farGround(air, scene.fogDensity, far);
        airSunLight.set(air.light.r, air.light.g, air.light.b, air.sunGain);
        air.haze.scaleToRef(far.haze, airFar);
        scene.fogColor.scaleAndAddToRef(far.fog, airFar);
      }
      m.setVector4("airToSun", airToSun);
      m.setVector2("airShare", airShare.set(far.sun, far.beams));
      m.setVector4("airSunLight", airSunLight);
      m.setColor3("airFar", airFar);
      m.setTexture("cloudsWere", clouds?.baked.were ?? extras.cloudMap);
      m.setTexture("cloudsAre", clouds?.baked.are ?? extras.cloudMap);
      m.setVector4("cloudShift", clouds?.baked.shift ?? none4);
      m.setVector2("cloudBlend", clouds?.baked.blend ?? none2);
      m.setColor3("cloudLight", clouds?.light ?? black);
      m.setColor3("cloudShade", clouds?.shade ?? black);
      m.setVector3("toCloudLight", clouds?.toLight ?? sun);
      m.setFloat("cloudBaseM", clouds?.baseM ?? 1);
      m.setTexture("cloudMap", extras.cloudMap);
    },
    dispose() {
      dome.dispose();
      m.dispose();
    },
  };
}
