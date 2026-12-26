/** A copy of a place's look to blend toward the next, so walking between moods eases instead of popping. */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { SUN_LEAST_SHARE } from "../sky/lights.js";
import type { SkyLook } from "../sky/sky.js";
import { blendGrade, copyGrade } from "./grade.js";

export function copyLook(look: SkyLook): SkyLook {
  return {
    sky: look.sky.clone(), fogDensity: look.fogDensity, ambient: look.ambient.clone(),
    skyLight: { color: look.skyLight.color.clone(), ground: look.skyLight.ground.clone(), intensity: look.skyLight.intensity },
    sun: { color: look.sun.color.clone(), intensity: look.sun.intensity, leastShare: look.sun.leastShare ?? SUN_LEAST_SHARE },
    moon: { color: look.moon.color.clone(), intensity: look.moon.intensity, nightFill: look.moon.nightFill,
      skyTint: look.moon.skyTint.clone(), airTint: look.moon.airTint.clone() },
    grade: copyGrade(look.grade), noon: look.noon ?? 1, midnight: look.midnight ?? 1,
  };
}

export function blendLook(look: SkyLook, to: SkyLook, k: number): SkyLook {
  const towards = (c: Color3, t: Color3) => Color3.LerpToRef(c, t, k, c);
  const by = (a: number, b: number) => a + (b - a) * k;
  towards(look.sky, to.sky);
  towards(look.ambient, to.ambient);
  towards(look.skyLight.color, to.skyLight.color);
  towards(look.skyLight.ground, to.skyLight.ground);
  towards(look.sun.color, to.sun.color);
  towards(look.moon.color, to.moon.color);
  towards(look.moon.skyTint, to.moon.skyTint);
  towards(look.moon.airTint, to.moon.airTint);
  look.fogDensity = by(look.fogDensity, to.fogDensity);
  look.skyLight.intensity = by(look.skyLight.intensity, to.skyLight.intensity);
  look.sun.intensity = by(look.sun.intensity, to.sun.intensity);
  look.sun.leastShare = by(look.sun.leastShare ?? SUN_LEAST_SHARE, to.sun.leastShare ?? SUN_LEAST_SHARE);
  look.moon.intensity = by(look.moon.intensity, to.moon.intensity);
  look.moon.nightFill = by(look.moon.nightFill, to.moon.nightFill);
  look.noon = by(look.noon ?? 1, to.noon ?? 1);
  look.midnight = by(look.midnight ?? 1, to.midnight ?? 1);
  blendGrade(look.grade, to.grade, k);
  return look;
}
