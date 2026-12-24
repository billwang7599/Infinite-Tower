import { MAX_WADERS } from "./waders.js";

/**
 * The GLSL of the water's detail tiers (tiers.ts), switched by the waterTier uniform, never a define, so a tier change
 * mid-fight compiles nothing. Written for this game from the textbook techniques: summed travelling waves with analytic
 * slopes, a two-layer interference pattern for caustics, a fresnel blend, a high-power specular for glitter.
 */

// Five waves (direction, wavelength in tiles, share): different headings and speeds, so the sum never reads as one
// sheet sliding by. Speed follows deep water's (it grows with the root of the wavelength), slowed for the look.
// The longest runs with the wind (the land's plants lean the same way, overworld/wind.ts on the land branch).
const SWELL = [
  [0.8, 0.6, 3.1, 0.34], [0.38, 0.92, 2.3, 0.26], [0.99, 0.12, 1.7, 0.2], [-0.35, 0.94, 1.25, 0.12],
  [0.6, -0.8, 0.9, 0.08],
] as const;
const SWELL_SPEED = 0.55;
const swellTerms = SWELL.map(([dx, dz, length, share]) => {
  const k = (2 * Math.PI / length).toFixed(4), w = (Math.sqrt(9.8 * 2 * Math.PI / length) * SWELL_SPEED).toFixed(4);
  return `  a = dot(vec2(${dx}, ${dz}), p) * ${k} - t * ${w};
  s += vec2(${dx}, ${dz}) * (${(share * 0.55).toFixed(4)} * cos(a));`;
}).join("\n");

/** The mirror: how fast it takes over as the eye sinks (Schlick's 5 is too shy for a painted world), how much of the
 * surface's slope bends the banks' reflection and how much the fine ripples do; and the body: how far the light on it
 * is greyed, how strongly its swell shades. `filmed`: how far a bog's
 * film cools and greys the sky it mirrors: a warm sky on brown water was mud. */
const MIRRORED = { power: 2.1, calm: 0.4, streak: 1.2, greyed: 0.6, roll: 0.3, filmed: 0.7 };

/** By night: how much brighter the mirrored sky and the moon's drawn glints are, and how far that sky is greyed (a night sky alone is royal blue), or the water is a hole in the land. */
const NIGHT = { sky: 1.1, greyed: 0.45, glint: 1.4 };

/** Wakes: rings running out from each wader; walking makes them stronger and closer together. */
const WAKE = { reachTiles: 1.6, crestsApartTiles: 0.32, speedTilesPerSec: 0.9, idle: 0.22, slope: 0.9, body: 0.16 };

export const DETAIL_FRAGMENT_DEFINITIONS = `
vec2 waterSwell(vec2 p, float t) {
  vec2 s = vec2(0.0);
  float a;
${swellTerms}
  return s;
}
vec2 waterWake(vec2 p, float t) {
  vec2 s = vec2(0.0);
  for (int i = 0; i < ${MAX_WADERS}; i++) {
    vec4 w = waterWaders[i];
    if (w.w == 0.0) continue;
    vec2 away = p - w.xy;
    float d = length(away);
    if (d > ${WAKE.reachTiles.toFixed(2)} || d < 0.001) continue;
    float strength = mix(${WAKE.idle.toFixed(2)}, 1.0, w.z);
    float phase = (d - t * ${WAKE.speedTilesPerSec.toFixed(2)} * (0.6 + 0.4 * w.z)) * ${(2 * Math.PI / WAKE.crestsApartTiles).toFixed(4)};
    float fade = smoothstep(${WAKE.body.toFixed(2)}, ${(WAKE.body + 0.12).toFixed(2)}, d) * (1.0 - d / ${WAKE.reachTiles.toFixed(2)});
    s += away / d * cos(phase) * strength * fade * fade * ${WAKE.slope.toFixed(2)};
  }
  return s;
}
// Two copies of the ripple heights drifting apart, folded at their sum's middle: bright thin lines where they meet.
float waterCaustic(vec2 p, float t) {
  float a = texture2D(waterRipples, p * 0.21 + vec2(t * 0.013, t * 0.007)).b;
  float b = texture2D(waterRipples, p * 0.17 - vec2(t * 0.009, -t * 0.011)).b;
  return pow(1.0 - abs(a + b - 1.0), 9.0);
}
`;

/** After the base normal: travelling swell and wakes on top of the flow-mapped ripples. */
export const DETAIL_NORMAL = `
vec2 waterSwellHere = vec2(0.0);
if (waterTier.x > 0.5) {
waterSwellHere = waterSwell(vPositionW.xz, waterTime);
waterSlope += waterLook.w * waterCalmHere * waterSwellHere;
waterSlope += waterWake(vPositionW.xz, waterTime);
normalW = normalize(vec3(-waterSlope.x, 1.0, -waterSlope.y));
}
`;

/**
 * The colour, replacing the base's sky and foam: a sky gradient, glitter from the sun or moon,
 * caustics on the bed seen through the shallows, foam that laps the bank, and a bog's slow scum.
 * waterSun: toward the sun or moon, its strength in w. waterSunColor: its colour. waterScum: colour, share of the
 * surface. The sky comes from skyShare.ts.
 */
export const DETAIL_COLOUR = `
if (waterTier.x > 0.5) {
  vec3 toLight = waterSun.xyz;
  float lightUp = clamp(toLight.y * 3.0, 0.0, 1.0) * waterSun.w;
  float eyeUp = max(viewDirectionW.y, 0.02), grazing = 1.0 - smoothstep(0.1, 0.6, eyeUp);
  // Ripples finer than the surface's own: they break the mirror into streaks at a low eye, and the sun into points.
  vec2 fine = texture2D(waterRipples, vPositionW.xz * 0.61 + vec2(waterTime * 0.021, -waterTime * 0.017)).rg * 2.0 - 1.0;
  vec2 fineSlope = fine * waterCalmHere * waterLook.w;
  vec3 skyN = normalize(vec3(-waterSlope.x - fineSlope.x, 1.0, -waterSlope.y - fineSlope.y));
  float fresnel = waterLook.y + (0.94 - waterLook.y) * pow(1.0 - clamp(dot(skyN, viewDirectionW), 0.0, 1.0), ${MIRRORED.power.toFixed(2)});
  vec3 calmer = normalize(vec3(-waterSlope.x * 0.35, 1.0, -waterSlope.y * 0.35));
  vec3 sky = waterSkyAt(reflect(-viewDirectionW, skyN), reflect(-viewDirectionW, calmer));
  // The banks and trees: a calmer mirror than the sky's, so a crown stays one shape, its edge drawn out in streaks.
  vec2 calm = waterSlope * ${MIRRORED.calm.toFixed(2)} + fineSlope * ${MIRRORED.streak.toFixed(2)};
  vec3 seenDir = reflect(-viewDirectionW, normalize(vec3(-calm.x, 1.0, -calm.y)));
  seenDir.y = max(seenDir.y, 0.02);
  vec4 seen = waterMirrorAt(vPositionW, seenDir);
  sky *= 1.0 + waterSkySun.w * ${NIGHT.sky.toFixed(2)};
  sky = mix(sky, dot(sky, vec3(0.25, 0.5, 0.25)) * mix(vec3(1.0), vec3(0.78, 1.02, 1.12), step(0.0001, waterScum.a)), max(waterSkySun.w * ${NIGHT.greyed.toFixed(2)}, ${MIRRORED.filmed.toFixed(2)} * step(0.0001, waterScum.a)));
  sky = mix(sky, seen.rgb, seen.a);
  // The sun's path: facets that catch it, tight and bright, in a softer sheen; long toward a low sun.
  vec3 sparkleN = normalize(vec3(-waterSlope.x - fine.x * 0.24 * waterCalmHere, 1.0, -waterSlope.y - fine.y * 0.24 * waterCalmHere));
  float facet = clamp(dot(reflect(-viewDirectionW, sparkleN), toLight), 0.0, 1.0);
  float sheen = clamp(dot(reflect(-viewDirectionW, skyN), toLight), 0.0, 1.0);
  float glare = pow(facet, 900.0) * 1.6 + pow(facet, 160.0) * 0.35 + pow(sheen, 40.0) * 0.16;
  // From above, with the sun behind you, no facet faces it: a few drawn glints stand in, small points in drifting
  // patches of open water.
  float patchAt = texture2D(waterRipples, vPositionW.xz * 0.11 + vec2(waterTime * 0.006, -waterTime * 0.004)).b;
  float point = texture2D(waterRipples, vPositionW.xz * 0.83 - vec2(waterTime * 0.013, waterTime * 0.019)).b;
  float glint = smoothstep(0.62, 0.8, patchAt) * smoothstep(0.7, 0.82, point) * smoothstep(0.3, 1.2, vWaterShore.x) * (1.0 - grazing);
  // Capped near the bloom threshold, so a sparkle stays a small bright point, never a round orb of bloom.
  vec3 glitter = min(waterSunColor * (glare + glint * (0.3 + waterSkySun.w * ${NIGHT.glint.toFixed(2)})) * lightUp * waterCalmHere, vec3(0.75));
  // Caustics where the bed is seen, under the eye's ray, fading with depth.
  // Wobbled by the same waves as the surface: the refraction, with no copy of the scene.
  vec2 bedAt = vPositionW.xz - viewDirectionW.xz / max(viewDirectionW.y, 0.25) * vWaterShore.y
    + (waterSwellHere * waterLook.w + waterR.xy * 0.05) * vWaterShore.y * 0.6;
  float shallow = exp(-vWaterShore.y * 2.2);
  vec3 caustic = waterSunColor * waterCaustic(bedAt, waterTime) * lightUp * shallow * shallow * 0.03;
  // Foam: only a soft rim where the water meets the bank, broken by the ripples.
  float rim = (1.0 - smoothstep(0.0, waterFoam.a, vWaterShore.x - waterR.z * 0.1)) * smoothstep(0.25, 0.65, waterR.z + 0.2);
  float foamHere = waterFoam.a > 0.0 ? clamp(rim * 0.3, 0.0, 1.0) : 0.0;
  // Per channel, red first (Beer-Lambert). One alpha lets the bed through by its least-absorbed share; the rest of
  // each channel's light is taken back off a guess at the bed's colour, so shallows go green as they deepen.
  float waterPath = vWaterShore.y / max(viewDirectionW.y, 0.2);
  vec3 keep = exp(-waterAbsorb.rgb * waterPath);
  float most = max(max(keep.r, keep.g), keep.b), through = most * (1.0 - fresnel);
  vec3 lost = (keep - most) * (1.0 - fresnel) * waterBed * clamp(diffuseBase, 0.0, 1.2);
  // The body: pale and silty over the shelf, deepening out to the look's own colour. Its light is greyed a little, or
  // a blue sky on blue-green water adds up to one flat, inky blue.
  vec3 bodyLight = clamp(diffuseBase, 0.0, 1.2);
  bodyLight = mix(bodyLight, vec3(dot(bodyLight, vec3(0.3, 0.55, 0.15))), ${MIRRORED.greyed.toFixed(2)});
  vec3 body = mix(diffuseColor, waterBed, 0.85 * exp(-vWaterShore.y * 3.2)) * bodyLight;
  // Slopes toward the light and away from it, so open water shows its swell from above.
  float roll = dot(waterSwellHere * waterCalmHere + waterR.xy * 0.15, normalize(toLight.xz + vec2(0.0001)));
  body *= 1.0 - roll * ${MIRRORED.roll.toFixed(2)};
  vec3 lit = body * (1.0 - most) * (1.0 - fresnel) + sky * fresnel + glitter + caustic * through + lost;
  // Scum: the bog's slow film, drifting a little and opaque where it lies.
  float scum = 0.0;
  if (waterScum.a > 0.0) {
    float n = texture2D(waterRipples, vPositionW.xz * 0.13 + vec2(waterTime * 0.0021, waterTime * 0.0013)).b;
    float m = texture2D(waterRipples, vPositionW.xz * 0.37 - vec2(waterTime * 0.0017, 0.0)).b;
    scum = smoothstep(1.0 - waterScum.a, 1.0 - waterScum.a + 0.18, n * 0.7 + m * 0.3);
    scum = max(scum, (1.0 - smoothstep(0.0, 0.35, vWaterShore.x)) * 0.8);
  }
  lit = mix(lit, waterFoam.rgb * clamp(diffuseBase, 0.0, 1.0), foamHere);
  lit = mix(lit, waterScum.rgb * clamp(diffuseBase + 0.15, 0.0, 1.2), scum);
  through *= (1.0 - foamHere) * (1.0 - scum);
  color = vec4(lit / max(1.0 - through, 0.001), 1.0 - through);
}
`;
