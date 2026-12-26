import { Constants } from "@babylonjs/core/Engines/constants.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { isPlayerLook, PLAYER, type Entity } from "@infinite-tower/shared";
import { ITEM_RAMPS } from "../../../gfx/items/items.js";
import type { Picture } from "../../../gfx/look/art.js";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import { colorsOf, type DrawnLook } from "../../../gfx/look/look.js";
import { PLAYER_WEAR, type Ramp } from "../../../gfx/look/palette.js";
import { BASE, DEEP, SHADOW } from "../../../gfx/look/pixels.js";
import { colorMaterial } from "../../materials.js";
import { TOON_ON } from "../../toon/flag.js";
import { markToon } from "../../toon/marks.js";
import type { ArenaScene } from "../scene.js";
import { buildBeard } from "./beard.js";
import { buildHead, faceTexels, HEAD, hairTexels } from "./head.js";
import { SHAPES, STARTER_WEAR, type BodyPart, type Extra, type PersonWear, type RampName, type Shape } from "./body.js";
import { loft, sectionAt, type Section } from "./loft.js";
import { buildSkeleton, M_PER_PX, restInModel, scaleOf, stretched, type JointName, type Joints } from "./skeleton.js";
import { swingFrame } from "./frame.js";
import { personMesh, type PersonMesh } from "./mesh.js";
import { bend, bendLike, buildSkin, partMesh, type PersonSkin } from "./skin.js";
import { hairPicture } from "./hairPicture.js";
import { portraitFace } from "./portraitFace.js";
import { fadesWhole } from "../lens.js";

/** Light every part gets even facing away from the sun, × its colour, so dark looks don't turn to silhouettes; low, as
 * the toon light's shade band already keeps the form (toon/tone.ts), and as before it with `?toon=0`. */
export const FILL_LIGHT = TOON_ON ? 0.2 : 0.5;
/** Lit full on, a part is its base tone × this; less than 1 so light hair and cloth keep their shape. */
const DIFFUSE_SHARE = 0.78;
/** linkEmissiveWithDiffuse multiplies it by the diffuse colour, already × DIFFUSE_SHARE. */
export const FILL_EMISSIVE = Color3.White().scale(FILL_LIGHT / DIFFUSE_SHARE);

const COLORS = ["skin", "hair", "iris", "cloth", "accent", "leather", "wool", "line", "linen"] as const;

export interface PersonBuild {
  look: DrawnLook;
  colors: Record<(typeof COLORS)[number], string>;
  shoulderM: number;
  waistM: number;
  hipM: number;
  armM: number;
  neckM: number;
  headM: number;
  reachM: number;
  legY: number;
  waistY: number;
  shoulderY: number;
  headY: number;
}

export function personBuild(look: DrawnLook): PersonBuild {
  const b = BATTLE_BUILDS[look.body], ramps = colorsOf(look), at = (j: JointName) => restInModel(j, look.body);
  const head = scaleOf("head") * M_PER_PX;
  // The hands are placed from the swing frame, not the body's own shoulder (frame.ts).
  return {
    look, colors: Object.fromEntries(COLORS.map((c) => [c, ramps[c]![BASE]])) as PersonBuild["colors"],
    ...swingFrame(look.body), waistM: b.waist * M_PER_PX, hipM: b.hip * M_PER_PX, armM: b.arm * M_PER_PX,
    neckM: b.neck * M_PER_PX, headM: HEAD.y * head, legY: at("hips").y, waistY: at("spine").y,
    headY: at("head").y + HEAD.middlePx * head,
  };
}

export const toMetres = (s: Section): Section => ({
  y: s.y * M_PER_PX, x: s.x * M_PER_PX, z: s.z * M_PER_PX, dz: (s.dz ?? 0) * M_PER_PX, dx: (s.dx ?? 0) * M_PER_PX,
});

export type MaterialKey = RampName | "face" | "hair" | "tie";

export interface Kit {
  scene: Scene;
  part: (mesh: Mesh, joint: TransformNode, material: StandardMaterial) => Mesh;
  mat: (key: MaterialKey) => StandardMaterial;
}

export interface PersonModel {
  /** Holds the skeleton half the player's height down, turned to face where they do. */
  holder: TransformNode;
  joints: Joints;
  materials: StandardMaterial[];
  /** Every part, for what's drawn over them all (the hit flash). */
  meshes: Mesh[];
  /** What bends its body (mesh.ts); null while it's the lofted one. */
  skin: PersonSkin | null;
}

export function disposePerson(m: PersonModel): void {
  m.skin?.dispose();
  m.holder.dispose();
  for (const material of m.materials) material.dispose(false, true);
}

/** `smooth`: sampled smooth and shrunk evenly far off (the face's soft ink, the hair's shine and shade), else as crisp pixels. */
function pictureTexture(scene: Scene, name: string, pic: Picture, smooth: boolean): RawTexture {
  const tex = RawTexture.CreateRGBATexture(new Uint8Array(pic.rgba.buffer), pic.width, pic.height, scene, smooth, false,
    smooth ? Texture.TRILINEAR_SAMPLINGMODE : Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.name = name;
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}

const ACCENT_DEPTH = 0.4;

/** How bright hair's base tone may be: paler (silver, blonde, pink), the sun burned it to a glowing white. */
const HAIR_MAX_BRIGHT = 0.6;
function hairLight(ramp: Ramp): Color3 {
  const { r, g, b } = Color3.FromHexString(ramp[BASE]);
  return Color3.White().scale(Math.min(1, HAIR_MAX_BRIGHT / Math.max(r, g, b)));
}

function flatPicture(c: Color3): Picture {
  return { width: 1, height: 1, rgba: new Uint8ClampedArray([c.r * 255, c.g * 255, c.b * 255, 255]) };
}

function personMaterial(scene: Scene, name: string, color: Color3): StandardMaterial {
  const m = colorMaterial(scene, name, color.scale(DIFFUSE_SHARE));
  m.linkEmissiveWithDiffuse = true;
  m.emissiveColor = FILL_EMISSIVE.clone();
  return m;
}

export function buildPerson(
  { scene, sky }: Pick<ArenaScene, "scene" | "sky">, e: Entity, parent: TransformNode, b: PersonBuild,
  wear: Readonly<Record<string, PersonWear>> = STARTER_WEAR, body: PersonMesh | null = personMesh(),
): PersonModel {
  const { look } = b, build = BATTLE_BUILDS[look.body];
  const ramps: Readonly<Record<string, Ramp>> = {
    ...ITEM_RAMPS, ...colorsOf(look), tie: colorsOf(look).accent!,
    ...(isPlayerLook(look) && { accent: PLAYER_WEAR.strap }), // a player's hem and cuffs, as brown as their strap
  };
  const materials = new Map<MaterialKey, StandardMaterial>(), meshes: Mesh[] = [];
  const trims = (key: MaterialKey) => key === "accent" || key === "tie";
  const mat = (key: MaterialKey): StandardMaterial => {
    let m = materials.get(key);
    if (m) return m;
    if (key === "face" || key === "hair") {
      m = personMaterial(scene, `person-${key}`, key === "hair" ? hairLight(ramps.hair!) : Color3.White());
      const pic = key === "face" ? (body ? portraitFace(look) : faceTexels(look)) : (body ? hairPicture : hairTexels)(ramps.hair! as Ramp);
      m.diffuseTexture = pictureTexture(scene, `person-${key}`, pic, true);
      if (key === "hair") m.backFaceCulling = false;
    } else {
      // Its brightness as a grey material and its hue as a one-texel picture: as a plain colour, bright light clipped
      // each channel to 1 before the colour was applied, so pale skin (hands, ears, neck) burned to white beside the
      // peach face. Split, it's lit as bright as before and clips to its own hue.
      // The accent (a sash, cuffs, a hair tie) is drawn part way to its deepest tone: a rich trim, never a neon stripe.
      const base = Color3.FromHexString(ramps[key]![BASE]);
      const color = trims(key) ? Color3.Lerp(base, Color3.FromHexString(ramps[key]![DEEP]), ACCENT_DEPTH) : base;
      const bright = Math.max(color.r, color.g, color.b, 1e-3);
      m = personMaterial(scene, `person-${key}`, new Color3(bright, bright, bright));
      m.diffuseTexture = pictureTexture(scene, `person-${key}`, flatPicture(color.scale(1 / bright)), false);
    }
    // The palette's own tones: the outline's colour, and the shade side's hue (a skin's shadow leans pink).
    const ramp = ramps[key === "face" ? "skin" : key]!;
    const lit = Color3.FromHexString(ramp[BASE]);
    markToon(m, { base: trims(key) ? Color3.Lerp(lit, Color3.FromHexString(ramp[DEEP]), ACCENT_DEPTH) : lit,
      shadow: Color3.FromHexString(ramp[SHADOW]) });
    materials.set(key, m);
    return m;
  };
  const part = (mesh: Mesh, joint: TransformNode, material: StandardMaterial): Mesh => {
    mesh.parent = joint;
    mesh.material = material;
    mesh.isPickable = false;
    meshes.push(mesh);
    return mesh;
  };

  const holder = new TransformNode(`person-${e}`, scene);
  holder.parent = parent;
  holder.position.y = -PLAYER.height / 2;
  const joints = buildSkeleton(scene, holder, look.body);

  const skin = body && buildSkin(scene, holder, joints, body, look.body);
  if (body && skin) wearBent(body, skin); else wearLofts();
  if (look.beard) buildBeard({ scene, part, mat }, joints.head, look.beard);

  for (const m of meshes) sky.castShadows(m);
  return { holder, joints, materials: [...materials.values()], meshes, skin };

  function wearLofts(): void {
    const covered: Partial<Record<BodyPart, RampName>> = Object.assign({}, ...Object.values(wear).map((w) => w.covers));
    for (const [name, shape] of Object.entries(SHAPES) as [BodyPart, Shape][]) {
      const sections = shape.sections(build).map(toMetres);
      for (const j of shape.joints) {
        const mesh = part(loft(scene, `person-${name}`, stretched(j, sections), shape.roundness), joints[j],
          mat(covered[name] ?? "skin"));
        // Its loft's +y turned to the joint's +z (ahead), its +z to down.
        if (shape.ahead) mesh.rotation.x = Math.PI / 2;
      }
    }
    for (const extra of Object.values(wear).flatMap((w) => w.extras ?? [])) {
      const shape = extra.on in SHAPES ? SHAPES[extra.on as BodyPart] : null, { band } = extra;
      const sections = extra.sections ? extra.sections(build) : [band!.from, band!.to].map((y) => {
        const s = sectionAt(shape!.sections(build), y);
        return { ...s, x: s.x + band!.grow, z: s.z + band!.grow };
      });
      const on = (shape?.joints ?? [extra.on as JointName]).filter((j) => !extra.side || j.endsWith(`.${extra.side}`));
      for (const j of on) {
        const mesh = loft(scene, `person-${extra.on}-trim`, stretched(j, sections.map(toMetres)),
          extra.roundness ?? shape?.roundness);
        part(mesh, joints[j], mat(extra.ramp));
      }
    }
    buildHead({ scene, part, mat }, fadesWhole(joints.head), joints.hair, look);
  }

  /** The body with its starter clothes is one mesh; only what's put on over them is lofted. */
  function wearBent(from: PersonMesh, on: PersonSkin): void {
    const head = fadesWhole(joints.head);
    for (const p of from.parts) {
      if (p.region === "hair" && !p.name.startsWith(`${look.hair}-`)) continue;
      const sways = p.region === "hair" && !p.name.endsWith("-still");
      const mesh = part(partMesh(scene, `person-${p.name}`, p, from.bones), p.joints ? holder : sways ? joints.hair : head,
        mat(p.region === "hair" && p.material === "accent" ? "tie" : p.material as MaterialKey));
      if (p.joints) bend(mesh, p, on);
    }
    for (const [slot, worn] of Object.entries(wear)) {
      if (worn === STARTER_WEAR[slot]) continue;
      for (const extra of worn.bent ?? worn.extras ?? []) lay(extra, on, from);
    }
  }
  function lay(extra: Extra, on: PersonSkin, from: PersonMesh): void {
    const shape = extra.on in SHAPES ? SHAPES[extra.on as BodyPart] : null;
    for (const j of (shape?.joints ?? [extra.on as JointName]).filter((j) => !extra.side || j.endsWith(`.${extra.side}`))) {
      const mesh = loft(scene, `person-${extra.on}-trim`, extra.sections!(build).map(toMetres), extra.roundness ?? shape?.roundness);
      part(mesh, joints[j], mat(extra.ramp));
      if (j === "spine" || j === "chest") bendLike(mesh, j, from, on);
    }
  }
}
