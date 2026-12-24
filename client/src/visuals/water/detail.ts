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

/** Wakes: rings running out from each wader; walking makes them stronger and closer together. */
const WAKE = { reachTiles: 1.6, crestsApartTiles: 0.32, speedTilesPerSec: 0.9, idle: 0.22, slope: 0.9, body: 0.16 };

export const DETAIL_FRAGMENT_DEFINITIONS = `
// The sky the water reflects toward a world direction: the one place to swap in a shared sky colour.
vec3 waterSkyAt(vec3 dir) {
  return mix(waterSky * 1.15, waterZenith, smoothstep(0.05, 0.7, dir.y));
}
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
 * surface. waterZenith: the sky overhead.
 */
export const DETAIL_COLOUR = `
if (waterTier.x > 0.5) {
  vec3 sky = waterSkyAt(waterUp);
  vec4 seen = waterMirrorAt(vPositionW, waterUp);
  sky = mix(sky, seen.rgb, seen.a);
  vec3 toLight = waterSun.xyz;
  float lightUp = clamp(toLight.y * 3.0, 0.0, 1.0) * waterSun.w;
  // Glitter: finer ripples than the surface's, so the sun breaks into points that come and go.
  vec2 fine = texture2D(waterRipples, vPositionW.xz * 0.61 + vec2(waterTime * 0.021, -waterTime * 0.017)).rg * 2.0 - 1.0;
  vec3 sparkleN = normalize(normalW + vec3(-fine.x, 0.0, -fine.y) * 0.22 * waterCalmHere);
  vec3 bounce = reflect(-viewDirectionW, sparkleN);
  float glare = pow(clamp(dot(bounce, toLight), 0.0, 1.0), 3000.0) * 3.0;
  float path = pow(clamp(dot(reflect(-viewDirectionW, normalW), toLight), 0.0, 1.0), 48.0) * 0.15;
  // Crests catch the sun or moon a little, so water at night still shows its ripples by the moon.
  float crest = smoothstep(0.58, 0.92, waterR.z) * waterCalmHere;
  vec3 glitter = waterSunColor * ((glare + path) * lightUp + crest * 0.07 * waterSun.w) * waterCalmHere;
  // Capped near the bloom threshold, so a sparkle stays a small bright point, never a round orb of bloom.
  glitter = min(glitter, vec3(0.6));
  // Caustics where the bed is seen, under the eye's ray, fading with depth.
  // Wobbled by the same waves as the surface: the refraction, with no copy of the scene.
  vec2 bedAt = vPositionW.xz - viewDirectionW.xz / max(viewDirectionW.y, 0.25) * vWaterShore.y
    + (waterSwellHere * waterLook.w + waterR.xy * 0.05) * vWaterShore.y * 0.6;
  float shallow = exp(-vWaterShore.y * 2.2);
  vec3 caustic = waterSunColor * waterCaustic(bedAt, waterTime) * lightUp * shallow * shallow * 0.05;
  // Foam: a soft rim at the bank, broken by the ripples, and faint lines that run in to it and break up.
  float rim = (1.0 - smoothstep(0.0, waterFoam.a, vWaterShore.x - waterR.z * 0.1)) * smoothstep(0.25, 0.65, waterR.z + 0.2);
  float lap = smoothstep(0.82, 0.98, sin(vWaterShore.x * 19.0 + waterTime * 1.7 + waterR.z * 7.0));
  lap *= 1.0 - smoothstep(waterFoam.a * 0.6, waterFoam.a * 4.0, vWaterShore.x);
  float foamHere = waterFoam.a > 0.0 ? clamp(rim * 0.5 + lap * 0.2, 0.0, 1.0) : 0.0;
  // Per channel, red first (Beer-Lambert). One alpha lets the bed through by its least-absorbed share; the rest of
  // each channel's light is taken back off a guess at the bed's colour, so shallows go green-blue as they deepen.
  float waterPath = vWaterShore.y / max(viewDirectionW.y, 0.2);
  vec3 keep = exp(-waterAbsorb.rgb * waterPath);
  float through = max(max(keep.r, keep.g), keep.b) * (1.0 - waterFresnel);
  vec3 lost = (keep - max(max(keep.r, keep.g), keep.b)) * (1.0 - waterFresnel) * waterBed * clamp(diffuseBase, 0.0, 1.2);
  vec3 lit = finalDiffuse * (1.0 - max(max(keep.r, keep.g), keep.b)) * (1.0 - waterFresnel) + sky * waterFresnel
    + finalSpecular * 0.5 + glitter + caustic * through + lost;
  // Scum: the bog's slow film, drifting a little and opaque where it lies.
  float scum = 0.0;
  if (waterScum.a > 0.0) {
    float n = texture2D(waterRipples, vPositionW.xz * 0.13 + vec2(waterTime * 0.0021, waterTime * 0.0013)).b;
    float m = texture2D(waterRipples, vPositionW.xz * 0.37 - vec2(waterTime * 0.0017, 0.0)).b;
    scum = smoothstep(1.0 - waterScum.a, 1.0 - waterScum.a + 0.18, n * 0.7 + m * 0.3);
    scum = max(scum, (1.0 - smoothstep(0.0, 0.35, vWaterShore.x)) * 0.8);
  }
  // Painted depth: the shelf by the bank leans to the ramp's pale teal, deepening out to the body's blue; and a few
  // drawn glints, sparse soft flecks of the sun drifting slowly on open water.
  float shelf = 1.0 - smoothstep(0.05, 1.2, vWaterShore.x);
  lit = mix(lit, mix(waterBed, finalDiffuse, 0.4) * clamp(diffuseBase, 0.0, 1.0) * 0.6, shelf * shelf * 0.3 * (1.0 - scum));
  float fleck = texture2D(waterRipples, vPositionW.xz * 0.11 + vec2(waterTime * 0.006, -waterTime * 0.004)).b;
  lit += waterSunColor * smoothstep(0.86, 0.93, fleck) * smoothstep(0.5, 1.5, vWaterShore.x) * lightUp * 0.22;
  lit = mix(lit, waterFoam.rgb * clamp(diffuseBase, 0.0, 1.0), foamHere * 0.6);
  lit = mix(lit, waterScum.rgb * clamp(diffuseBase + 0.15, 0.0, 1.2), scum);
  through *= (1.0 - foamHere * 0.6) * (1.0 - scum);
  color = vec4(lit / max(1.0 - through, 0.001), 1.0 - through);
}
`;
