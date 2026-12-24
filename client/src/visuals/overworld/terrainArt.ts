import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { seededRandom, type Theme } from "@infinite-tower/shared";
import { CAMPFIRE_FRAMES, drawCampfire, REGION_LOOKS } from "../regions/index.js";
import { spriteMaterial } from "../sprites.js";
import { waterMaterial } from "../water/water.js";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { pixelCanvas } from "../sprites.js";
import { PROP_ART, type Pen } from "./props.js";
import { cutoutMaterial, standingQuad } from "./scene.js";
import { holeIn } from "./holePlugin.js";
import { swayIn } from "./sway.js";
import { townArt, type TownArt } from "./buildings.js";
import { isTall, type PropKind } from "./scenery.js";
import { solidArt, type SolidArt } from "./solids/solids.js";
import { stallLooks, type StallLooks } from "./stalls.js";
import { smoothFire } from "./paint/campfire.js";
import { smoothSprite, SMOOTH_SMALL } from "./paint/smallArt.js";
import { SMOOTH_ON } from "./smooth.js";
import { smoothLedgeTextures } from "./paint/ledgeLook.js";

/** Seen only by shadow maps: the camera's layer mask leaves this bit out. */
export const SHADOW_ONLY_LAYER = 0x10000000;

export interface PropTemplate { quad: Mesh; card: Mesh | null; height: number }

export interface TerrainArt {
  looks: Record<"counter" | "hearth" | "quarry", readonly [StandardMaterial, StandardMaterial]>;
  town: TownArt;
  /** Statues, fences, carts, cranes, shacks, ruins and rubble, as 3D shapes. */
  solids: SolidArt;
  stalls: StallLooks;
  /** The campfire's stones and logs, and its flame's frames (its own light: kept out of the fog, drawn under the cel flame where one is drawn). */
  fire: { base: StandardMaterial; flame: StandardMaterial[] };
  water(theme: Theme): StandardMaterial;
  /** `variant`: which of the kind's pictures (propVariant), 0 for kinds drawn one way. */
  prop(kind: PropKind, mirrored: boolean, variant?: number): PropTemplate;
}

export function lit(scene: Scene, name: string, tex: DynamicTexture): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.specularColor = Color3.Black();
  return m;
}

function tiled(tex: DynamicTexture): DynamicTexture {
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

export function terrainArt(scene: Scene): TerrainArt {
  const tile = (name: string, draw: (pen: Pen) => void) =>
    lit(scene, `overworld-${name}`, tiled(pixelCanvas(scene, name, 32, 32, draw, false)));
  const stalls = stallLooks(scene, (name, tex) => lit(scene, name, tex), tile("brick", drawBricks));
  const waters = new Map<Theme, StandardMaterial>(), materials = new Map<string, StandardMaterial>();
  const templates = new Map<string, PropTemplate>();
  const looks: TerrainArt["looks"] = {
    counter: stalls.counter, hearth: stalls.hearth,
    quarry: SMOOTH_ON
      ? smoothLedgeTextures(scene).map((t, k) => lit(scene, `overworld-cut-${k ? "face" : "top"}`, t)) as [StandardMaterial, StandardMaterial]
      : [tile("cut-top", drawCutTop), tile("cut-face", drawCutFace)],
  };
  for (const pair of Object.values(looks)) for (const m of pair) holeIn(m);
  return {
    town: townArt(scene),
    solids: solidArt(scene),
    looks,
    stalls,
    fire: SMOOTH_ON ? smoothFireOutOfFog(scene) : {
      base: spriteMaterial(scene, "campfire-base", drawCampfire(0, "base")),
      flame: CAMPFIRE_FRAMES.map((f) => {
        const m = spriteMaterial(scene, `campfire-flame-${f}`, drawCampfire(f, "flame"));
        m.fogEnabled = false;
        return m;
      }),
    },
    water(theme) {
      let m = waters.get(theme);
      if (!m) waters.set(theme, m = waterMaterial(scene, `water-${theme}`, REGION_LOOKS[theme].water));
      return m;
    },
    prop(kind, mirrored, variant = 0) {
      const key = `${kind}${variant ? `-${variant}` : ""}${mirrored ? "-mirrored" : ""}`;
      let tpl = templates.get(key);
      if (tpl) return tpl;
      const art = PROP_ART[kind], width = art.widthPx / PX_PER_TILE, height = art.heightPx / PX_PER_TILE;
      const pictureKey = `${kind}${variant ? `-${variant}` : ""}`;
      let material = materials.get(pictureKey);
      if (!material) {
        materials.set(pictureKey, material = cutoutMaterial(scene, `prop-${pictureKey}`, propTexture(scene, kind, 31, variant)));
        swayIn(material, kind, height);
      }
      const quad = standingQuad(scene, `prop-${key}`, width, height);
      quad.material = material;
      let card: Mesh | null = null;
      if (isTall(kind)) {
        // Its shadow comes from an upright card turned to the light, never edge-on as the quad turns to the camera.
        card = standingQuad(scene, `prop-card-${key}`, width, height);
        card.rotation.x = 0;
        card.material = material;
        card.layerMask = SHADOW_ONLY_LAYER;
        card.isVisible = false;
      }
      for (const m of [quad, card]) if (m && mirrored) mirrorUVs(m);
      quad.isVisible = false;
      templates.set(key, tpl = { quad, card, height });
      return tpl;
    },
  };
}

function smoothFireOutOfFog(scene: Scene): TerrainArt["fire"] {
  const fire = smoothFire(scene);
  for (const m of fire.flame) m.fogEnabled = false;
  return fire;
}

function propTexture(scene: Scene, kind: PropKind, seed: number, variant = 0): DynamicTexture {
  const art = PROP_ART[kind], rand = seededRandom(seed + variant * 17), smooth = SMOOTH_ON ? SMOOTH_SMALL[kind] : undefined;
  if (smooth) return smoothSprite(scene, `prop-${kind}${variant ? `-${variant}` : ""}`, art.widthPx, art.heightPx, smooth, rand, variant);
  return pixelCanvas(scene, `prop-${kind}`, art.widthPx, art.heightPx, (pen) => art.draw(pen, rand));
}

/** Mirrors the picture without a negative scale, which would draw each instance on its own. */
function mirrorUVs(mesh: Mesh): void {
  const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
  for (let k = 0; k < uvs.length; k += 2) uvs[k] = 1 - uvs[k]!;
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}

function drawBricks(pen: Pen): void {
  const rand = seededRandom(3);
  pen.rect(0, 0, 32, 32, "#3a3540");
  for (let row = 0; row < 4; row++) {
    const y = row * 8, shift = row % 2 ? 6 : 0;
    for (let x = -shift; x < 32; x += 12) {
      const tone = ["#7a7280", "#6c6573", "#857c89", "#71697a"][Math.floor(rand() * 4)]!;
      pen.rect(x + 1, y + 1, 11, 6, tone);
      pen.rect(x + 1, y + 1, 11, 1, "#9a92a0");
      pen.rect(x + 1, y + 6, 11, 1, "#55505c");
      if (rand() < 0.35) pen.rect(x + 2 + rand() * 7, y + 5, 3, 2, "#4f7a3a");
    }
  }
}

const CUT = {
  joint: "#8a806c", face: ["#b9af98", "#b0a68f", "#c2b8a1"], hi: "#d2c9b3", lo: "#9c927d", drill: "#7a705e",
};
const CUT_SLABS = [
  [0, 0, 15, 11], [16, 0, 16, 11], [0, 12, 20, 9], [21, 12, 11, 9], [0, 22, 11, 10], [12, 22, 20, 10],
] as const;

function drawCutTop(pen: Pen): void {
  const rand = seededRandom(11);
  pen.rect(0, 0, 32, 32, CUT.joint);
  for (const [x, y, w, h] of CUT_SLABS) {
    pen.rect(x, y, w, h, CUT.face[Math.floor(rand() * 3)]!);
    pen.rect(x, y, w, 1, CUT.hi);
  }
  for (let i = 0; i < 40; i++) pen.rect(rand() * 32, rand() * 32, 1, 1, rand() < 0.5 ? CUT.lo : CUT.hi);
}

function drawCutFace(pen: Pen): void {
  const rand = seededRandom(13);
  pen.rect(0, 0, 32, 32, CUT.joint);
  for (let row = 0; row < 4; row++) {
    const y = row * 8, shift = row % 2 ? 8 : 0;
    for (let x = -shift; x < 32; x += 16) {
      pen.rect(x + 1, y + 1, 15, 7, CUT.face[Math.floor(rand() * 3)]!);
      pen.rect(x + 1, y + 1, 15, 1, CUT.hi);
      pen.rect(x + 1, y + 7, 15, 1, CUT.lo);
      for (let k = 3; k < 15; k += 4) if (rand() < 0.5) pen.rect(x + k, y + 2, 1, 4, CUT.drill);
    }
  }
}
