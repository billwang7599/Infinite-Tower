import { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import {
  Body, clamp, damp, Enemy, Fighter, Health, Player, PLAYER, SkillObject, Skilled, weaponItemIn, Wielder, type Entity,
  type PlayerData, type Vec2, type Vec3, type World,
} from "@infinite-tower/shared";
import { blocking, WEAR } from "@infinite-tower/shared/fight";
import { VIEWS, type BattleFacing } from "../../gfx/look/art.js";
import { blocksView, insideSelf } from "../../modes/battle/camera.js";
import { LocalPlayer } from "../../modes/components.js";
import type { Blobs } from "../sky/blobs.js";
import { fighter } from "./battle.js";
import { blinkedOut } from "./blink.js";
import { bladeEdge, dropBlade, holdBlade, placeBlade, showCue, type HeldBlade } from "./blade.js";
import { pullString } from "./bow.js";
import { bowDrawOf } from "./bowMotion.js";
import { fpShare, holdInView, restShoulders } from "./firstPerson.js";
import { newFpSway, swayArms, type FpSway } from "./fpSway.js";
import { facingSeen, playerBlade, SPRITE_SIZE, spritePose, STAGGERED } from "./pose.js";
import type { ArenaScene } from "./scene.js";
import { dropPerson, framePerson, newPerson, type PersonDrawing } from "./person/animation.js";
import { lookOf } from "./skillLooks.js";
import { buildSlash, placeSlash, trailKindOf, type Slash } from "./slash.js";
import { motionOf, WEAPON_LOOKS } from "./weapons.js";
import {
  foeReachM, headBall, headDrawn, type HeadFadePart, headFadePart, headMeshes, headPartSeen, headSeenGoal, neckMeshes, SELF_HEAD_FADE,
} from "./selfFade.js";

/** The blob shadow looks this far down for the floor. */
const SHADOW_REACH = 30;
const SHADOW_LENGTH_M = 1.1;
const HEAVY_WINDUP_STRETCH = 0.9;
const SEE_THROUGH_ALPHA = 0.3;

/** Where the sprite's center sits above the body's, so its bottom edge stays on the feet. */
const spriteY = (stretch: number, bob: number): number => -PLAYER.height / 2 + (SPRITE_SIZE / 2) * stretch + bob;

interface PlayerSprite {
  ctx: ArenaScene;
  node: TransformNode;
  plane: Mesh;
  shadows: Blobs;
  slash: Slash;
  /** Accumulated walk-cycle phase, for bobbing. */
  walkPhase: number;
  /** Smoothed squash/stretch factor. */
  stretch: number;
  /** The hitstun the current stagger began with (0: not staggered). */
  staggerTime: number;
  /** The frames are alpha-tested, which ignores the mesh's visibility: leaving, the sprite fades in this blended copy. */
  fading: StandardMaterial | null;
  facing: BattleFacing;
  sword: StandardMaterial;
  blade: HeldBlade | null;
  person: PersonDrawing | null;
  armsInView: boolean;
  sway: FpSway;
  /**
   * How whole your own head is drawn (selfFade.ts), eased; its parts (found once per model) and all that's drawn for
   * them (found again until their outline hulls are made).
   */
  headSeen: number;
  head: { of: object; parts: AbstractMesh[]; neck: AbstractMesh[]; faded: AbstractMesh[]; drawn: AbstractMesh[]; bands: HeadFadePart[] } | null;
}

interface Stance extends Pick<PlayerData, "action" | "actionTime" | "actionDir" | "way" | "grounded"> {
  leaving: boolean;
  aim: Vec2;
}
type StanceOf = (world: World, e: Entity) => Stance;

const playerStance: StanceOf = (world, e) => {
  const { action, actionTime, actionDir, way, grounded, leftArena } = world.require(e, Player);
  return { action, actionTime, actionDir, way, grounded, leaving: leftArena, aim: world.require(e, Skilled).aim };
};

const ENEMY_STAGGERS = ["staggered", "stunned"];

const enemyStance: StanceOf = (world, e) => {
  const { state, stateTime, yaw } = world.require(e, Enemy), facing = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const action = ENEMY_STAGGERS.includes(state) ? "stagger" : blocking(world, e) ? "block" : "none";
  return { action, actionTime: stateTime, actionDir: world.require(e, Wielder).swing?.dir ?? facing, way: null,
    grounded: true, leaving: false, aim: facing };
};

const personVisual = (kind: "player" | "enemy", stanceOf: StanceOf) => fighter<PlayerSprite>(kind, {
  spawn, dispose, frame: (sprite, world, e, dt) => frame(sprite, world, e, dt, stanceOf(world, e)),
});

export const playerVisual = personVisual("player", playerStance);
export const personEnemyVisual = personVisual("enemy", enemyStance);

function spawn(ctx: ArenaScene, _world: World, e: Entity, node: TransformNode): PlayerSprite {
  const { scene, materials } = ctx;

  const plane = MeshBuilder.CreatePlane(`sprite-${e}`, { width: SPRITE_SIZE, height: SPRITE_SIZE }, scene);
  plane.parent = node;
  plane.position.y = spriteY(1, 0);
  plane.billboardMode = Mesh.BILLBOARDMODE_Y;
  plane.material = materials.player.back.stand[0]!;
  plane.setEnabled(!ctx.pixel.player3d);

  const shadows = ctx.sky.blobs(materials.blobShadow, SHADOW_LENGTH_M, 0.7);

  return {
    ctx, node, plane, shadows, slash: buildSlash(scene, `${e}`, materials.slashFx), walkPhase: 0, stretch: 1,
    staggerTime: 0, fading: null, facing: "back",
    sword: materials.slashFx, blade: null, person: ctx.pixel.player3d ? newPerson() : null, armsInView: false, sway: newFpSway(),
    headSeen: 1, head: null,
  };
}

function fadingCopy(sprite: PlayerSprite, picture: StandardMaterial): StandardMaterial {
  if (!sprite.fading) {
    const m = sprite.fading = new StandardMaterial(`${sprite.plane.name}-fading`, sprite.ctx.scene);
    m.disableLighting = true;
    m.specularColor = Color3.Black();
    m.backFaceCulling = false;
    m.useAlphaFromDiffuseTexture = true;
    m.transparencyMode = Material.MATERIAL_ALPHATESTANDBLEND;
  }
  sprite.fading.diffuseTexture = picture.diffuseTexture;
  sprite.fading.emissiveColor.copyFrom(picture.emissiveColor);
  return sprite.fading;
}

// The plane goes with the body's node; the shadow and sword effects aren't under it.
function dispose(sprite: PlayerSprite): void {
  sprite.shadows.dispose();
  sprite.fading?.dispose();
  sprite.slash.mesh.dispose();
  dropBlade(sprite.blade);
  if (sprite.person) dropPerson(sprite.person);
}

function frame(sprite: PlayerSprite, world: World, e: Entity, dt: number, player: Stance): void {
  const { ctx } = sprite, health = world.require(e, Health), { swing, hands } = world.require(e, Wielder);
  const weapon = weaponItemIn(hands), motion = weapon && motionOf(weapon);
  sprite.staggerTime = STAGGERED.includes(player.action) ? Math.max(sprite.staggerTime, health.hitstun) : 0;
  // A broken guard (wear.ts) reels open in a daze of its own until the blow or its time ends it.
  const broken = health.guardBroken > 0 ? WEAR.breakTime - health.guardBroken : undefined;
  const stagger = { left: health.hitstun, of: sprite.staggerTime, ...(broken !== undefined && { broken }) };
  const hidden = world.has(e, LocalPlayer) && insideSelf(ctx.battle.view.eye, world.require(e, Body).pos);
  if (sprite.person) {
    if (sprite.armsInView) restShoulders(sprite.person);
    framePerson(sprite.person, ctx, sprite.node, world, e, dt, player, stagger);
    const share = hidden && ctx.pixel.steps === null ? fpShare(ctx.battle.view.eye, ctx.battle.blend.pos(world, e)) : 0;
    sprite.armsInView = share > 0;
    if (sprite.armsInView) holdInView(sprite.person, ctx.battle.view, share, dt, swayOf(sprite, world, e, player, dt));
    else sprite.person.inView = null;
  } else drawSprite(sprite, world, e, dt, player, stagger);
  if (sprite.person?.model) {
    const { holder, joints } = sprite.person.model, arms = [joints["upper_arm.R"], joints["upper_arm.L"]];
    for (const m of holder.getChildMeshes()) m.isVisible = !hidden || arms.some((arm) => m.isDescendantOf(arm));
    if (world.has(e, LocalPlayer) && !player.leaving) seeOverHead(sprite, world, hidden, dt);
  }

  const blade = sprite.person?.blade ?? sprite.blade;
  const edge = blade?.root.isEnabled() ? bladeEdge(blade.hand, WEAPON_LOOKS[blade.weapon]) : null;
  placeSlash(sprite.slash, motion?.trail(swing) ?? null, edge, dt, trailKindOf(swing));

  let imbued = null;
  for (const [, o] of world.query(SkillObject)) {
    if (o.kind === "imbue" && o.caster === e) imbued = lookOf(o.skill.segments[o.segment]!.elements);
  }
  const sword = ctx.skills.slashFor(imbued);
  if (sword !== sprite.sword) {
    sprite.sword = sword;
    sprite.slash.mesh.material = sword;
  }
}

/** Your own head goes see-through while it covers the locked foe, in a view from behind you (selfFade.ts). */
function seeOverHead(sprite: PlayerSprite, world: World, hidden: boolean, dt: number): void {
  const { ctx } = sprite, model = sprite.person!.model!, lock = ctx.battle.lock, foe = lock === null ? undefined : world.get(lock, Body);
  if (sprite.head?.of !== model) {
    const parts = headMeshes(model.meshes, model.joints), neck = neckMeshes(model.meshes, model.joints), faded = [...parts, ...neck];
    sprite.head = { of: model, parts, neck, faded, drawn: faded, bands: [] };
  }
  if (sprite.head.drawn.length === sprite.head.faded.length) {
    sprite.head.drawn = headDrawn(sprite.head.faded);
    sprite.head.bands = sprite.head.drawn.map((m) => headFadePart(m, sprite.head!.neck));
  }
  const head = sprite.head.parts, ball = !hidden && foe && lock !== null ? headBall(head) : null;
  let goal = 1;
  if (ball && foe && lock !== null) {
    const at = ctx.battle.blend.pos(world, lock);
    goal = headSeenGoal(ctx.battle.view.eye, ball.at, ball.radiusM, {
      at: { x: at.x, y: at.y - foe.centerHeight, z: at.z },
      heightM: world.get(lock, Fighter)?.heightM ?? 2 * foe.centerHeight,
      radiusM: world.get(lock, Enemy)?.def.radius ?? PLAYER.radius,
      reachM: foeReachM(world.get(lock, Enemy)?.def.attacks),
    });
  }
  const was = sprite.headSeen;
  sprite.headSeen = damp(sprite.headSeen, goal, SELF_HEAD_FADE.rate, dt);
  if (Math.abs(sprite.headSeen - goal) < 1e-3) sprite.headSeen = goal;
  if (sprite.headSeen !== was || sprite.headSeen < 1) {
    const { drawn, bands } = sprite.head;
    for (let i = 0; i < drawn.length; i++) drawn[i]!.visibility = headPartSeen(bands[i] ?? "face", sprite.headSeen);
  }
}

function swayOf(sprite: PlayerSprite, world: World, e: Entity, player: Stance, dt: number): Vec3 {
  const { vel } = world.require(e, Body), pose = sprite.person?.pose, { yaw, pitch } = sprite.ctx.battle.view;
  const free = player.action === "none" && !pose?.swing && !pose?.held?.block;
  return swayArms(sprite.sway, {
    speed: Math.hypot(vel.x, vel.z), stridePhase: sprite.person?.gait ?? 0, grounded: player.grounded, free, yaw, pitch,
  }, dt);
}

function drawSprite(
  sprite: PlayerSprite, world: World, e: Entity, dt: number, player: Stance, stagger: { left: number; of: number; broken?: number },
): void {
  const { ctx } = sprite;
  const body = world.require(e, Body), health = world.require(e, Health);
  const wielder = world.require(e, Wielder), { swing, hands } = wielder, weapon = weaponItemIn(hands);
  const motion = weapon && motionOf(weapon);
  const p = sprite.node.position, vel = body.vel;
  const alive = health.hp > health.floor;

  const speed = Math.hypot(vel.x, vel.z);
  const walking = alive && player.grounded && speed > 0.5 && (player.action === "none" || player.action === "run");
  sprite.walkPhase = walking ? sprite.walkPhase + dt * speed * 2.4 : 0;
  const bob = Math.abs(Math.sin(sprite.walkPhase)) * 0.08;

  const targetStretch = !alive ? 1
    : player.action === "dodge" ? 0.72
    : !player.grounded ? 1 + clamp(Math.abs(vel.y) * 0.015, -0.12, 0.15)
    : swing?.attack === "heavy" && swing.step < swing.liveAt ? HEAVY_WINDUP_STRETCH
    : 1;
  sprite.stretch = damp(sprite.stretch, targetStretch, 18, dt);
  const pose = spritePose(player, wielder, alive, sprite.stretch, stagger);
  const { aim } = player;
  sprite.facing = facingSeen(ctx.battle.view.eye, p, aim, sprite.facing);
  const look = ctx.looks.get(e);
  const picture = look?.battleSprite(sprite.facing, pose.pose, pose.frame)
    ?? ctx.materials.player.back[pose.pose][pose.frame]!;
  ctx.sky.tintAt(p, picture.emissiveColor);
  const lock = ctx.battle.lock, target = lock === null ? undefined : world.get(lock, Body);
  const feet = (b: typeof body) => ({ ...b.pos, y: b.pos.y - b.centerHeight });
  const seeThrough = ctx.tuning().fade && !player.leaving && target !== undefined && world.has(e, LocalPlayer)
    && blocksView(ctx.battle.view.eye, feet(body), SPRITE_SIZE, feet(target), 2 * target.centerHeight);
  if (ctx.tuning().fade && !player.leaving) sprite.plane.visibility = seeThrough ? SEE_THROUGH_ALPHA : 1;
  const shown = player.leaving || seeThrough ? fadingCopy(sprite, picture) : picture;
  if (sprite.plane.material !== shown) sprite.plane.material = shown;
  sprite.plane.scaling.set(pose.scaleX, pose.scaleY, 1);
  sprite.plane.position.y = spriteY(sprite.stretch, bob);
  sprite.plane.position.x = pose.pose === "stagger" ? Math.sin(health.hitstun * 45) * 0.06 : 0;

  const blinked = blinkedOut(alive, health.invuln, world.has(e, LocalPlayer));
  sprite.plane.isVisible = !blinked && !(world.has(e, LocalPlayer) && insideSelf(ctx.battle.view.eye, body.pos));

  const facing = swing?.dir ?? aim, faceYaw = Math.atan2(facing.x, facing.z);
  if (weapon !== sprite.blade?.weapon) {
    dropBlade(sprite.blade);
    sprite.blade = weapon && holdBlade(ctx, e, sprite.node, weapon, faceYaw);
  }
  const hand = look?.handAt(sprite.facing, pose.pose, pose.frame) ?? null;
  sprite.blade?.root.setEnabled(hand !== null && !blinked);
  if (sprite.blade && motion && hand) {
    const { position } = sprite.plane, across = hand[0] / VIEWS.battle.width - 0.5;
    const up = 0.5 - hand[1] / VIEWS.battle.height;
    placeBlade(sprite.blade, ctx.camera, {
      x: position.x + across * SPRITE_SIZE * pose.scaleX, y: position.y + up * SPRITE_SIZE * pose.scaleY,
    }, faceYaw, playerBlade(player, wielder, alive, motion), dt);
  }
  if (sprite.blade) showCue(sprite.blade.cue, alive ? swing : null);
  const drawing = sprite.blade?.bow && bowDrawOf(world, e);
  if (sprite.blade?.bow) pullString(sprite.blade.bow, drawing?.drawn ?? 0, alive && (drawing?.nocked ?? false));


  // The old sprite-days blob, stretched along the sun: only where the contact patch isn't drawn (Low).
  const below = ctx.contact?.on() ? null : ctx.battle.fight?.physics.floorBelow(p.x, p.y, p.z, SHADOW_REACH) ?? null;
  if (below !== null) {
    const floorY = p.y - below;
    const height = p.y - body.centerHeight - floorY;
    // The sprite's visibility is 1 unless the fighter is fading out; the shadow fades with it.
    const scale = Math.max(0.3, 1 - height * 0.12);
    sprite.shadows.place({ x: p.x, y: floorY, z: p.z }, below, scale, sprite.plane.visibility);
  } else {
    sprite.shadows.place(null, 0);
  }
}
