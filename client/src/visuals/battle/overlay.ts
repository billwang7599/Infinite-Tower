import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import {
  appliedStrength, Body, clamp, drawnPower, drawTime, dualWielding, Fighter, FighterStats, Health, isMelee, Player,
  SCREEN_DIR, Skilled, smoothstep, weaponIn, Wielder, type Hand,
  type Entity, type PlayerData, type SwingData, type SwingDir, type Vec3, type Weapon, type WielderData, type World,
} from "@infinite-tower/shared";
import type { FightState } from "@infinite-tower/shared/fight";
import { AIMING } from "../../modes/battle/aim.js";
import { LocalPlayer } from "../../modes/components.js";
import { drawChantWords } from "./chantWords.js";
import { drawNumbers } from "./numbers.js";
import type { ArenaScene } from "./scene.js";
import { drawStun } from "./stunned.js";

// One for each way, on the side it comes from: right, top, left, bottom.
const WEDGES = 4;
// In the HUD's CSS pixels. The ring's centre sits clear above the foe's bar and its statuses (BossBar, ~110 px up).
export const AIM_HUD = {
  ringAboveBottomPx: 176, ringRadiusPx: 48, wedgeLengthPx: 18, wedgeThickPx: 5, ringEdgePx: 1.6, stabOfMark: 0.55,
  crossGapPx: 3, crossArmPx: 5, crossThickPx: 1.5, crossEdgePx: 1, dotRadiusPx: 2.5, meterLengthPx: 120,
  meterThickPx: 7, meterUnderCrossPx: 22, bodyRingRadiusM: 0.64, markGrowMost: 2.2, markLengthPx: 15, markThickPx: 2,
  handGapPx: 24, handLengthPx: 22, handThickPx: 4,
};
const DIM = "rgba(232, 223, 200, 0.3)";
export const LIT_MARK = "rgba(217, 88, 60, 0.95)";
const LIT = LIT_MARK;
/** The ring's dim marks: pale enough to read on dark ground, edged dark enough to read on pale. */
export const MARK_DIM = "rgba(232, 223, 200, 0.7)";
export const MARK_EDGE = "rgba(22, 23, 27, 0.9)";
const CROSS = "rgba(232, 223, 200, 0.9)";
const EDGE = "rgba(22, 23, 27, 0.5)";
/** From behind, the ring circles your body (AIM_HUD.bodyRingRadiusM round it), centred on the chest: this share of
 * your height above your feet, so its top mark clears your head. */
const RING_CHEST_SHARE = 0.63;
/** Its most, as a share of the screen's height, however near the eye comes. */
const RING_MOST_SHARE = 1 / 3;
const MARKER_GAP_M = 0.5;
const MARKER_SPIN_RAD_PER_SEC = 2.5;
const MARKER_WAIST_M = 0.17;
const MARKER_HALF_HEIGHT_M = 0.3;
const MARKER_RGB = [221, 68, 45] as const;
/** The marker's tallest on screen, a share of its height: about its size from the shoulder view at sword's reach. */
export const MARKER_MAX_SHARE = 0.1;
const MARKER_SIDE_SHADE = 0.25;
const MARKER_UNDERSIDE_SHADE = 0.15;

export function wedgeOf(way: SwingDir): number {
  const going = SCREEN_DIR[way];
  return (Math.round(Math.atan2(-going.y, -going.x) / (2 * Math.PI / WEDGES)) + WEDGES) % WEDGES;
}

/**
 * You've fallen: the picture's edges go quiet, a cool dark grey laid over them (it darkens and takes the colour out at
 * once), hardly touching the middle where your body lies. It comes in smoothly over `inTime`, stays as long as you're
 * down and goes quickly if you're not after all; never a flash, so "Reduce flashes and shake" only slows it.
 */
export const DEATH_SHADE = {
  rgb: "26, 29, 37", middle: 0.1, edge: 0.7, clearShare: 0.32, inTime: 1.4, calmInTime: 2.2, outTime: 0.3,
} as const;

/** How far in the shade is (0 to 1, before smoothstepping) after another `dt`. */
export const deathShade = (share: number, down: boolean, calm: boolean, dt: number): number =>
  clamp(share + (down ? dt / (calm ? DEATH_SHADE.calmInTime : DEATH_SHADE.inTime) : -dt / DEATH_SHADE.outTime), 0, 1);

/**
 * The shade this far in, as the overlay canvas's own background: under all it draws, and painted only as it changes
 * (a full-screen fill on the canvas every frame is slow in Firefox). Round in the frame's own shape, to its corners.
 */
export function deathShadeCss(share: number): string {
  if (share <= 0) return "";
  const { rgb, middle, edge, clearShare } = DEATH_SHADE;
  const stops = [0, 0.25, 0.5, 0.75, 1].map((at) => {
    const a = (middle + (edge - middle) * smoothstep(0, 1, at)) * smoothstep(0, 1, share);
    return `rgba(${rgb}, ${a.toFixed(3)}) ${(100 * (clearShare + (1 - clearShare) * at)).toFixed(1)}%`;
  });
  return `radial-gradient(ellipse farthest-corner at center, ${stops.join(", ")})`;
}

export interface RingLights { lit: number; stab: boolean }

export function ringLights(way: SwingDir, swing: SwingData | null): RingLights {
  return { lit: wedgeOf(way), stab: swing !== null && swing.way === "stab" && swing.step < swing.liveAt };
}

export interface DrawMeter { share: number; minShare: number }

export interface AimHud {
  ring: RingLights | null; crosshair: boolean; dot: boolean; meter: DrawMeter | null; hand: Hand | null;
}

function drawMeterOf(player: PlayerData, weapon: Weapon | null, strength: number): DrawMeter | null {
  if (!weapon || isMelee(weapon)) return null;
  return {
    share: player.action === "draw" ? drawnPower(weapon, player.actionTime, strength) : 0,
    minShare: drawnPower(weapon, drawTime(weapon, "minTime", strength), strength),
  };
}

export function aimHud(
  player: PlayerData, hp: number, swing: SwingData | null, way: SwingDir, fighting: boolean,
  weapon: Weapon | null = null, panned = false, hands: WielderData["hands"] | null = null, strength = 0,
): AimHud {
  if (hp <= 0 || !fighting) return { ring: null, crosshair: false, dot: false, meter: null, hand: null };
  return {
    ring: player.way === null ? null : ringLights(way, swing), crosshair: AIMING.includes(player.action),
    dot: panned, meter: drawMeterOf(player, weapon, strength),
    hand: hands && dualWielding(hands) ? hands.active : null,
  };
}

type AimLayout = ReturnType<typeof aimLayout>;

/** The ring's centre from behind, from the body's centre (`Body.pos.y`), its centre height and its full height. */
export const ringCentreY = (centreY: number, centerHeight: number, heightM: number): number =>
  centreY - centerHeight + RING_CHEST_SHARE * heightM;

/**
 * From behind (`body`, your body on screen) the ring circles your body, its wedges clear of your outline, kept whole
 * on screen; with your body off screen (null) it sits low in the middle.
 */
export function aimLayout(widthPx: number, heightPx: number, scale: number, body: ScreenPoint | null = null) {
  const leastPx = AIM_HUD.ringRadiusPx * scale;
  const ringRadiusPx = body
    ? clamp(AIM_HUD.bodyRingRadiusM * body.pxPerM, leastPx, Math.max(leastPx, heightPx * RING_MOST_SHARE)) : leastPx;
  // The marks grow with the ring (as far as markGrowMost), so they read at any distance.
  const grow = clamp(ringRadiusPx / leastPx, 1, AIM_HUD.markGrowMost) * scale;
  const wedgeLengthPx = AIM_HUD.wedgeLengthPx * grow, wedgeThickPx = AIM_HUD.wedgeThickPx * grow;
  const margin = ringRadiusPx + wedgeLengthPx / 2;
  const ring = body
    ? { x: clamp(body.x, margin, widthPx - margin), y: clamp(body.y, margin, heightPx - margin) }
    : { x: widthPx / 2, y: heightPx - AIM_HUD.ringAboveBottomPx * scale };
  return {
    ring, ringRadiusPx, crosshair: { x: widthPx / 2, y: heightPx / 2 }, scale, grow, wedgeLengthPx, wedgeThickPx,
    edgePx: AIM_HUD.ringEdgePx * grow,
    /** The stab's diamond, centre to tip: a little over half a swing mark's length, so it's as tall as one. */
    stabPx: wedgeLengthPx * AIM_HUD.stabOfMark,
  };
}

/** The draw meter: just under the crosshair while it shows (you look there to aim), else across the ring's centre. */
export function meterSpan(
  { ring, crosshair, scale }: AimLayout, byCrosshair = false,
): { left: number; right: number; y: number } {
  const half = (AIM_HUD.meterLengthPx * scale) / 2;
  const at = byCrosshair ? { x: crosshair.x, y: crosshair.y + AIM_HUD.meterUnderCrossPx * scale } : ring;
  return { left: at.x - half, right: at.x + half, y: at.y };
}

export interface ScreenPoint { x: number; y: number; pxPerM: number }

type Project = (at: Vec3) => ScreenPoint | null;

const viewed = new Vector3(), projected = new Vector3();

export function onScreen(at: Vec3, camera: Camera, widthPx: number, heightPx: number): ScreenPoint | null {
  Vector3.TransformCoordinatesFromFloatsToRef(at.x, at.y, at.z, camera.getViewMatrix(), viewed);
  if (viewed.z < camera.minZ) return null;
  const projection = camera.getProjectionMatrix();
  Vector3.TransformCoordinatesToRef(viewed, projection, projected);
  return {
    x: ((projected.x + 1) / 2) * widthPx,
    y: ((1 - projected.y) / 2) * heightPx,
    pxPerM: (projection.m[5]! * heightPx) / 2 / viewed.z,
  };
}

// Drawn at full resolution on a canvas of its own over the pixel-art render, so it reads as HUD.
export function arenaOverlay(
  ctx: ArenaScene, canvas: HTMLCanvasElement,
): { frame(world: World | null, dt: number): void } {
  const g = canvas.getContext("2d")!;
  let spinRad = 0, drawn = false, shade = 0, shaded = 0;
  const showShade = () => {
    if (shade === shaded) return;
    canvas.style.background = deathShadeCss(shade);
    shaded = shade;
  };
  return {
    frame(world, dt) {
      const widthPx = Math.round(canvas.clientWidth * devicePixelRatio);
      const heightPx = Math.round(canvas.clientHeight * devicePixelRatio);
      if (canvas.width !== widthPx || canvas.height !== heightPx) {
        canvas.width = widthPx;
        canvas.height = heightPx;
      } else if (drawn) g.clearRect(0, 0, widthPx, heightPx);
      drawn = world !== null;
      spinRad += MARKER_SPIN_RAD_PER_SEC * dt;
      if (!world) {
        shade = 0;
        showShade();
        return;
      }
      const mine = world.first(LocalPlayer, Health)?.[2];
      shade = deathShade(shade, mine !== undefined && mine.hp <= mine.floor, ctx.battle.settings.camera.get().calmFx, dt);
      showShade();
      const project: Project = (at) => onScreen(at, ctx.camera, widthPx, heightPx);
      drawStun(g, ctx, world, widthPx, heightPx);
      for (const [e, skilled] of world.query(Skilled)) {
        const node = ctx.nodes.get(e);
        if (skilled.chanting && node && !world.has(e, LocalPlayer)) drawChantWords(g, project, skilled, node.position);
      }
      drawMarker(g, ctx, world, project, spinRad);
      drawNumbers(g, ctx.numbers, project, dt);
      drawAim(g, ctx, world, widthPx, heightPx, project);
    },
  };
}

function drawAim(
  g: CanvasRenderingContext2D, ctx: ArenaScene, world: World, widthPx: number, heightPx: number, project: Project,
): void {
  const me = world.first(LocalPlayer, Player, Wielder, Health);
  if (!me) return;
  const fighting = ctx.battle.outcome.state === "fighting";
  const panned = ctx.battle.freeCamera === "pan";
  const { ring, crosshair, dot, meter, hand } = aimHud(
    me[2], me[4].hp, me[3].swing, ctx.battle.way, fighting, weaponIn(me[3].hands), panned, me[3].hands,
    appliedStrength(me[3].hands, world.get(me[0], FighterStats)?.strength ?? 0));
  const at = ctx.battle.blend.pos(world, me[0]), { centerHeight } = world.require(me[0], Body);
  const chest = { ...at, y: ringCentreY(at.y, centerHeight, world.get(me[0], Fighter)?.heightM ?? 2 * centerHeight) };
  const body = project(chest);
  const layout = aimLayout(widthPx, heightPx, devicePixelRatio, body), H = AIM_HUD;
  const { ring: { x, y }, ringRadiusPx: r, crosshair: centre, scale: s, grow } = layout;
  if (meter) {
    g.strokeStyle = EDGE;
    g.lineWidth = H.ringEdgePx * s;
    drawMeter(g, meter, layout, crosshair);
  }
  g.strokeStyle = MARK_EDGE;
  g.lineWidth = layout.edgePx;
  if (ring) {
    const { wedgeLengthPx: long, wedgeThickPx: thick } = layout;
    for (let i = 0; i < WEDGES; i++) {
      const a = (i * 2 * Math.PI) / WEDGES;
      g.setTransform(1, 0, 0, 1, x + Math.cos(a) * r, y - Math.sin(a) * r);
      g.rotate(-a);
      g.fillStyle = i === ring.lit ? LIT : MARK_DIM;
      g.beginPath();
      g.rect(-thick / 2, -long / 2, thick, long);
      g.fill();
      g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (hand) {
    const off = r + H.handGapPx * grow, w = H.handThickPx * grow, h = H.handLengthPx * grow;
    for (const [side, dx] of [["leftHand", -off], ["rightHand", off]] as const) {
      g.fillStyle = side === hand ? LIT : MARK_DIM;
      g.beginPath();
      g.rect(x + dx - w / 2, y - h / 2, w, h);
      g.fill();
      g.stroke();
    }
  }
  if (ring?.stab) {
    const r = layout.stabPx;
    g.fillStyle = LIT;
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x, y - r);
    g.lineTo(x - r, y);
    g.lineTo(x, y + r);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.strokeStyle = EDGE;
  g.lineWidth = H.crossEdgePx * s;
  g.fillStyle = CROSS;
  if (dot) {
    g.beginPath();
    g.arc(centre.x, centre.y, H.dotRadiusPx * s, 0, 2 * Math.PI);
    g.fill();
    g.stroke();
  }
  if (!crosshair) return;
  const gap = H.crossGapPx * s, arm = H.crossArmPx * s, thick = H.crossThickPx * s;
  g.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const w = dx === 0 ? thick : arm, h = dx === 0 ? arm : thick;
    g.rect(centre.x + dx * (gap + arm / 2) - w / 2, centre.y + dy * (gap + arm / 2) - h / 2, w, h);
  }
  g.rect(centre.x - thick / 2, centre.y - thick / 2, thick, thick);
  g.fill();
  g.stroke();
}

function drawMeter(g: CanvasRenderingContext2D, meter: DrawMeter, layout: AimLayout, byCrosshair: boolean): void {
  const { left, right, y } = meterSpan(layout, byCrosshair), s = layout.scale, tip = (AIM_HUD.meterThickPx * s) / 2;
  const bar = new Path2D();
  for (const [px, py] of [[left, y], [left + tip, y - tip], [right - tip, y - tip], [right, y], [right - tip, y + tip],
    [left + tip, y + tip]] as const) bar.lineTo(px, py);
  bar.closePath();
  const at = (share: number) => left + tip + (right - left - 2 * tip) * share;
  g.fillStyle = DIM;
  g.fill(bar);
  if (meter.share > 0) {
    g.save();
    g.clip(bar);
    g.fillStyle = meter.share >= 1 ? LIT : CROSS;
    g.fillRect(left, y - tip, (meter.share >= 1 ? right : at(meter.share)) - left, 2 * tip);
    g.restore();
  }
  g.stroke(bar);
  const w = AIM_HUD.markThickPx * s, h = AIM_HUD.markLengthPx * s;
  for (const [share, colour] of [[meter.minShare, CROSS], [1, LIT]] as const) {
    g.fillStyle = colour;
    g.fillRect(at(share) - w / 2, y - h / 2, w, h);
    g.strokeRect(at(share) - w / 2, y - h / 2, w, h);
  }
}

/** The foe the lock marker hangs over: the locked one, while the fight goes on (once decided, none, as the ring). */
export const markedFoe = (lock: Entity | null, state: FightState): Entity | null =>
  state === "fighting" ? lock : null;

/**
 * `[top, bottom, ...waist]` shrunk toward the lower tip if the marker stands taller than its cap: from close up
 * (the foe right by the eye) a marker sized in metres would cover the foe's head.
 */
export function capMarker(points: readonly ScreenPoint[], heightPx: number): ScreenPoint[] {
  const [top, bottom] = points as [ScreenPoint, ScreenPoint];
  const scale = Math.min(1, MARKER_MAX_SHARE * heightPx / Math.max(1e-9, bottom.y - top.y));
  if (scale === 1) return [...points];
  return points.map((p) => ({
    x: bottom.x + (p.x - bottom.x) * scale, y: bottom.y + (p.y - bottom.y) * scale, pxPerM: p.pxPerM * scale,
  }));
}

function drawMarker(
  g: CanvasRenderingContext2D, ctx: ArenaScene, world: World, project: Project, spinRad: number,
): void {
  const lock = markedFoe(ctx.battle.lock, ctx.battle.outcome.state);
  const body = lock === null ? undefined : world.get(lock, Body);
  if (!body) return;
  const { x, z } = body.pos, y = body.pos.y + 2 * body.centerHeight + MARKER_GAP_M;
  const up = project({ x, y: y + MARKER_HALF_HEIGHT_M, z }), down = project({ x, y: y - MARKER_HALF_HEIGHT_M, z });
  const waist = [0, 1, 2, 3].map((k) => {
    const a = spinRad + (k * Math.PI) / 2;
    return project({ x: x + Math.cos(a) * MARKER_WAIST_M, y, z: z + Math.sin(a) * MARKER_WAIST_M });
  });
  if (!up || !down || waist.some((p) => !p)) return;
  const [top, bottom, ...corners] = capMarker([up, down, ...(waist as ScreenPoint[])], g.canvas.height) as
    [ScreenPoint, ScreenPoint, ...ScreenPoint[]];
  const midX = (top.x + bottom.x) / 2, widthPx = MARKER_WAIST_M * top.pxPerM;
  const faces = corners.flatMap((a, k) => {
    const b = corners[(k + 1) % 4]!;
    return [[top, a, b], [bottom, a, b]] as const;
  });
  // Farthest first: a facet's corners nearer the camera take more pixels a metre.
  faces.sort((f1, f2) => f1[1].pxPerM + f1[2].pxPerM - f2[1].pxPerM - f2[2].pxPerM);
  g.lineWidth = 1;
  for (const [tip, a, b] of faces) {
    // Unlit, a turning octahedron's facets would be one flat red: shading them shows the turn.
    const right = clamp(((a.x + b.x) / 2 - midX) / widthPx, -1, 1);
    const shade = 1 - MARKER_SIDE_SHADE * (right + 1) / 2 - (tip === bottom ? MARKER_UNDERSIDE_SHADE : 0);
    const [red, green, blue] = MARKER_RGB.map((c) => Math.round(c * shade));
    g.fillStyle = g.strokeStyle = `rgb(${red}, ${green}, ${blue})`;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.lineTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.closePath();
    g.fill();
    g.stroke();
  }
}
