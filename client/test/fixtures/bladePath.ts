import { NullEngine, Quaternion, Scene, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import {
  PLAYER_LOOK, WAYS, type GuardKind, type PlayerAction, type SwingData, type Way,
} from "@infinite-tower/shared";
import { holdingOf } from "../../src/visuals/battle/blade.js";
import { setMotionClips } from "../../src/visuals/battle/clips/clip.js";
import { overlayDanger } from "../../src/visuals/battle/danger.js";
import { ARM_POLE, bladeReach, reachBoth, reachUnder } from "../../src/visuals/battle/person/animation.js";
import { buildPerson, personBuild } from "../../src/visuals/battle/person/model.js";
import { personPose, POSED_JOINTS, type PersonMoment } from "../../src/visuals/battle/person/pose.js";
import { MOTIONS, WEAPON_LOOKS } from "../../src/visuals/battle/weapons.js";
import type { Sky } from "../../src/visuals/sky/sky.js";
import { playerDoing } from "./players.js";
import { swingSteps } from "./swings.js";

/**
 * Where a 3D player's hands are and which way what they hold points, in the world, through every guard, block, swing
 * (charged and burst ones too), dodge, stagger, walk, run, jump, bow and off-hand action, either hand: the fight's own
 * reading of the body, which its proportions must never move.
 */
export interface HandsAt { what: string; at: number[] }

const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as Sky;

interface Moment {
  what: string; action: PlayerAction; way: Way | null; swing: SwingData | null; guard: GuardKind | null;
  two?: boolean; bow?: number; o?: Partial<PersonMoment>; grounded?: boolean; t?: number;
}

function moments(): Moment[] {
  const all: Moment[] = [];
  for (const [name, guard, two] of [["one", "one"], ["dual", "dual"], ["shield", "shield"], ["two", "one", true]] as const) {
    for (const way of [null, ...WAYS.filter((w) => w !== "stab")] as const) {
      for (const action of ["none", "block"] as const) all.push({ what: `${name} ${action} ${way}`, action, way, swing: null, guard, two });
    }
    for (const attack of ["light", "heavy"] as const) {
      for (const way of WAYS) {
        for (const swing of swingSteps(attack, way).filter((_s, i, a) => i % 2 === 0 || i === a.length - 1)) {
          all.push({ what: `${name} ${attack} ${way} ${swing.step}`, action: "attack", way, swing, guard, two });
        }
      }
    }
  }
  const one = { swing: null, way: null, guard: "one" } as const;
  for (const t of [0.04, 0.12, 0.2, 0.3]) {
    for (const [x, z] of [[0, 1], [1, 0], [0, -1]] as const) {
      all.push({ ...one, what: `dodge ${t} ${x},${z}`, action: "dodge", t, o: { dodge: { x, z } } });
    }
  }
  for (const left of [0.5, 0.3, 0.1]) all.push({ ...one, what: `stagger ${left}`, action: "stagger", o: { stagger: { left, of: 0.6 } } });
  for (const action of ["chant", "cast", "write", "use", "bag", "run"] as const) all.push({ ...one, what: action, action, t: 0.5 });
  for (const speed of [1.5, 5]) {
    for (let k = 0; k < 6; k++) {
      all.push({ ...one, what: `walk ${speed} ${k}`, action: "none", o: { walk: { phase: k * Math.PI / 3, speed, way: { x: 0, z: 1 } } } });
    }
  }
  all.push({ ...one, what: "airborne", action: "none", grounded: false });
  all.push({ ...one, what: "landing", action: "none", o: { landing: 0.5 } });
  for (const kind of ["dash", "run"] as const) {
    for (const swing of swingSteps("heavy", "rl").filter((_, i) => i % 3 === 0)) {
      all.push({ ...one, what: `burst ${kind} ${swing.step}`, action: "attack", way: "rl",
        swing: { ...swing, burst: { kind, slide: false, speed: 9, x: 0, z: 1 } } });
    }
  }
  for (const swing of swingSteps("heavy", "tb").filter((s) => s.step < s.liveAt)) {
    all.push({ ...one, what: `charged ${swing.step}`, action: "attack", way: "tb",
      swing: { ...swing, charge: 6, move: {} as never } });
  }
  for (const drawn of [0, 0.5, 1]) all.push({ what: `bow draw ${drawn}`, action: "draw", way: null, swing: null, guard: null, bow: drawn });
  all.push({ what: "bow rest", action: "none", way: null, swing: null, guard: null, bow: 0 });
  return all;
}

const r = (n: number) => Math.round(n * 1000) / 1000;

/** `clear`: the arms go round the body (as drawn); off, each hand goes straight to its target. */
export function handsAt(clear = true): HandsAt[] {
  setMotionClips(true);
  const scene = new Scene(new NullEngine()), build = personBuild(PLAYER_LOOK);
  const { joints } = buildPerson({ scene, sky }, 1, new TransformNode("player", scene), build);
  const out: HandsAt[] = [];
  for (const side of [1, -1] as const) {
    for (const m of moments()) {
      const bow = m.bow !== undefined ? WEAPON_LOOKS["training-bow"].bow! : null;
      const player = { ...playerDoing(m.action, m.t ?? 1, m.way === "stab" ? null : m.way), grounded: m.grounded ?? true };
      const p = personPose(player, { swing: m.swing }, bow ? MOTIONS.ranged : MOTIONS.melee, {
        build, side, alive: true, dodge: { x: 0, z: 1 }, stagger: { left: 0, of: 0 }, deadTime: 0, time: 0,
        walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, guard: m.guard, twoHanded: !!m.two,
        ...(bow && { bow: { ...bow, drawn: m.bow! } }), ...m.o,
      });
      overlayDanger(p, m.swing, false, 0.3, { x: -side * build.shoulderM * 0.4, y: build.shoulderY, z: build.reachM * 0.85 },
        p.gripped);
      for (const name of POSED_JOINTS) joints[name].rotation.set(p.joints[name].x, p.joints[name].y, p.joints[name].z);
      joints.root.position.copyFromFloats(p.shift.x, p.rootY, p.shift.z);
      if (!clear) {
        // Straight for it, from the body the fight's pose has, its weight not laid on.
        for (const name of ["hips", "spine", "chest"] as const) {
          joints[name].rotation.set(p.under[name].x, p.under[name].y, p.under[name].z);
        }
        joints.root.position.copyFromFloats(0, p.under.rootY, 0);
      }
      const turn = holdingOf(p.blade, p.edge, new Quaternion());
      const off = p.off ? holdingOf(p.off.blade, p.off.edge, new Quaternion()) : Quaternion.Identity();
      const pole = (s: 1 | -1) => ({ x: s * ARM_POLE.x, y: ARM_POLE.y, z: ARM_POLE.z });
      const offHeld = m.guard === "dual" ? WEAPON_LOOKS["kobold-blade"] : null;
      if (clear) {
        reachUnder(joints, build.look.body, side, p.under, p.shift, p.hand, turn, { hand: p.offHand, holding: off,
          held: offHeld, free: p.offFree }, bow ? null : WEAPON_LOOKS.sword, p.gripped ? 1 : 0);
      } else reachBoth(joints, build.look.body, side, { at: new Vector3(p.hand.x, p.hand.y, p.hand.z), turn, pole: pole(side),
        blade: bladeReach(bow ? null : WEAPON_LOOKS.sword) }, { at: new Vector3(p.offHand.x, p.offHand.y, p.offHand.z),
        turn: off, pole: pole(-side as 1 | -1), blade: bladeReach(offHeld) },
      p.gripped ? 1 : 0, false);
      const at: number[] = [];
      // The sword hand always; the other when it holds a shield, a blade or the hilt. (A drawn bow's string hand: the
      // toy-like body's arm fell short of the string, reaching across it.)
      const held = [side === 1 ? "R" : "L", ...(m.guard === "dual" || m.guard === "shield" || p.gripped
        ? [side === 1 ? "L" : "R"] : [])] as const;
      for (const s of held) {
        const grip = joints[s === "R" ? "grip.R" : "grip.L"].computeWorldMatrix(true);
        const way = Vector3.TransformNormal(Vector3.Up(), grip), edge = Vector3.TransformNormal(Vector3.Right(), grip);
        at.push(...[...grip.getTranslation().asArray(), ...way.asArray(), ...edge.asArray()].map(r));
      }
      out.push({ what: `${side} ${m.what}`, at });
    }
  }
  scene.dispose();
  return out;
}
