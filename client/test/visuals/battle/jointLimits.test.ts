import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { NullEngine, Quaternion, Scene, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import {
  DEFAULT_LOOK, FIXED_DT, WAYS, type EnemyState, type GuardKind, type SwingData, type Way,
} from "@infinite-tower/shared";
import { CAMERA_VIEWS } from "../../../src/modes/battle/camera.js";
import { orbitBack } from "../../../src/modes/orbit.js";
import { JOINT_LIMITS } from "../../../src/visuals/battle/arm.js";
import { holdBlade, holdingOf } from "../../../src/visuals/battle/blade.js";
import { grippedClipPose, setMotionClips } from "../../../src/visuals/battle/clips/clip.js";
import { holdInView, restShoulders } from "../../../src/visuals/battle/firstPerson.js";
import { newPerson, reachArms, type PersonDrawing } from "../../../src/visuals/battle/person/animation.js";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { personPose, POSED_JOINTS } from "../../../src/visuals/battle/person/pose.js";
import type { Joints } from "../../../src/visuals/battle/person/skeleton.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { MOTIONS, strokeOf, wayCut, WEAPON_LOOKS } from "../../../src/visuals/battle/weapons.js";
import type { Sky } from "../../../src/visuals/sky/sky.js";
import { reachKobold } from "../../../src/visuals/enemies/kobold-swordsman/animation.js";
import { koboldFromClip } from "../../../src/visuals/enemies/kobold-swordsman/clip.js";
import { buildKobold, SWORDSMAN_BUILD, type KoboldModel } from "../../../src/visuals/enemies/kobold-swordsman/model.js";
import { koboldPose } from "../../../src/visuals/enemies/kobold-swordsman/pose.js";
import { GREATSWORD_BUILD } from "../../../src/visuals/enemies/kobold-greatsword/animation.js";
import { playerDoing } from "../../fixtures/players.js";
import { swingAt, swingSteps } from "../../fixtures/swings.js";

const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as Sky;
const BUILD = personBuild(DEFAULT_LOOK);
const moment = { build: BUILD, alive: true, dodge: { x: 0, z: 1 }, stagger: { left: 0, of: 0 }, deadTime: 0, time: 0,
  walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } } };
const EPS_RAD = 1e-3;

const angle = (a: Vector3, b: Vector3): number =>
  Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(a.normalizeToNew(), b.normalizeToNew()))));
const deg = (rad: number): string => `${((rad * 180) / Math.PI).toFixed(0)}°`;

interface Worst { elbow: number; elbowAt: string; wrist: number; wristAt: string }
const newWorst = (): Worst => ({ elbow: 0, elbowAt: "", wrist: 0, wristAt: "" });

function note(w: Worst, shoulder: Vector3, elbow: Vector3, hand: Vector3, blade: Vector3, what: string): void {
  const fore = hand.subtract(elbow), fold = angle(elbow.subtract(shoulder), fore), wrist = angle(fore, blade);
  if (fold > w.elbow) Object.assign(w, { elbow: fold, elbowAt: what });
  if (wrist > w.wrist) Object.assign(w, { wrist, wristAt: what });
}

function within(w: Worst, who: string): void {
  assert.ok(w.elbow <= JOINT_LIMITS.elbowFoldRad + EPS_RAD, `${who}: the elbow folds ${deg(w.elbow)} at ${w.elbowAt}`);
  assert.ok(w.wrist <= JOINT_LIMITS.wristRad + EPS_RAD, `${who}: the wrist bends ${deg(w.wrist)} at ${w.wristAt}`);
}

function noteArm(w: Worst, joints: Joints, s: "R" | "L", what: string): void {
  const at = (j: keyof Joints) => joints[j].computeWorldMatrix(true).getTranslation();
  const blade = Vector3.TransformNormal(Vector3.Up(), joints[`grip.${s}`].computeWorldMatrix(true));
  note(w, at(`upper_arm.${s}`), at(`forearm.${s}`), at(`hand.${s}`), blade, what);
}

interface Held {
  what: string; action: "none" | "block"; way: Way | null; guard: GuardKind; swing: SwingData | null; twoHanded?: true;
}

function moments(twoHanded = false): Held[] {
  const all: Held[] = [];
  for (const guard of twoHanded ? ["one"] as const : ["one", "dual", "shield"] as const) {
    for (const way of [null, ...WAYS.filter((w) => w !== "stab")] as const) {
      for (const action of ["none", "block"] as const) {
        all.push({ what: `${guard} ${action} ${way}`, action, way, guard, swing: null, ...(twoHanded && { twoHanded }) });
      }
    }
  }
  for (const attack of ["light", "heavy"] as const) {
    for (const way of WAYS) {
      for (const swing of swingSteps(attack, way)) {
        all.push({ what: `${attack} ${way} step ${swing.step}`, action: "none", way, guard: "one", swing,
          ...(twoHanded && { twoHanded }) });
      }
    }
  }
  return all;
}

const CLIPS = [true, false] as const;
const SWINGING: readonly EnemyState[] = ["weapon", "weaponRecover", "weaponWindup"];
const motionName = (clips: boolean) => (clips ? "clips" : "code");

describe("the 3D player's sword arm bends only as a real arm can", () => {
  afterEach(() => setMotionClips(true));

  function body(twoHanded: boolean, motions: readonly boolean[] = CLIPS, keep = (_m: Held) => true): void {
    for (const clips of motions) {
      setMotionClips(clips);
      const scene = new Scene(new NullEngine());
      const { joints } = buildPerson({ scene, sky }, 1, new TransformNode("player", scene), BUILD);
      const worst = newWorst();
      for (const side of [1, -1] as const) {
        const s = side === 1 ? "R" : "L";
        for (const m of moments(twoHanded).filter(keep)) {
          const player = playerDoing(m.swing ? "attack" : m.action, 1, m.way === "stab" ? null : m.way);
          const p = personPose(player, { swing: m.swing }, MOTIONS.melee,
            { ...moment, side, guard: m.guard, twoHanded: !!m.twoHanded });
          for (const name of POSED_JOINTS) {
            joints[name].rotation.set(p.joints[name].x, p.joints[name].y, p.joints[name].z);
          }
          joints.root.position.y = p.rootY;
          const turn = holdingOf(p.blade, p.edge, new Quaternion());
          const off = p.off ? holdingOf(p.off.blade, p.off.edge, new Quaternion()) : Quaternion.Identity();
          reachArms(joints, BUILD.look.body, side, p.hand, turn, { hand: p.offHand, holding: off,
            held: m.guard === "dual" ? WEAPON_LOOKS["kobold-blade"] : null }, WEAPON_LOOKS.sword, p.gripped ? 1 : 0);
          noteArm(worst, joints, s, `${side} ${m.what}`);
          if (p.gripped) noteArm(worst, joints, s === "R" ? "L" : "R", `${side} ${m.what}, the other hand`);
        }
      }
      scene.dispose();
      within(worst, `its body${twoHanded ? ", both hands on the hilt" : ""}, ${motionName(clips)}`);
    }
  }

  test("its body: guards, blocks and every swing, either hand, clips or code", () => body(false));
  const blocks = (m: Held) => m.action === "block";
  test("its body with both hands on the hilt: on guard and every two-handed swing, either hand", () =>
    body(true, [true], (m) => !blocks(m)));
  // The block is held across the body, the blade toward the other side, so the hand on the pommel sits on the sword
  // side with its forearm pointing back against the blade (about 154°), in either motion.
  test("its body with both hands on the hilt, blocking", {
    todo: "the two-handed block's pose (open: see the clips-two-hand PR)",
  }, () => body(true, CLIPS, blocks));
  // The old motion has no two-handed cuts: both hands are held before the chest while the blade sweeps as one hand's
  // would, so its wide cuts bend a wrist far past the limit (about 177°).
  test("its body with both hands on the hilt in the old motion (?motion=code)", {
    todo: "the old motion has no two-handed cuts (open: see the clips-two-hand PR)",
  }, () => body(true, [false], (m) => !blocks(m)));

  const fp = CAMERA_VIEWS.fp, feet = { x: 2, y: 0.7, z: -1 }, back = orbitBack(0, fp.lockPitchRad);
  const o = { ...feet, y: feet.y + fp.orbitHeightM };
  const view = { yaw: 0, pitch: fp.lockPitchRad, fovRad: fp.fovRad,
    eye: { x: o.x + back.x * fp.distanceM, y: o.y + back.y * fp.distanceM, z: o.z + back.z * fp.distanceM },
    at: { x: o.x - back.x, y: o.y - back.y, z: o.z - back.z } };
  const PER_SEC = 60;

  // Your own body isn't drawn in first person, only the arms, so only they are checked there.
  test("first person: from each guard and block into every swing and back, either hand, clips or code", () => {
    for (const clips of CLIPS) {
      setMotionClips(clips);
      const scene = new Scene(new NullEngine()), node = new TransformNode("player", scene);
      node.position.set(feet.x, feet.y, feet.z);
      const model = buildPerson({ scene, sky }, 1, node, BUILD);
      const ctx = { scene, sky, bows: new Map() } as unknown as ArenaScene;
      const worst = newWorst();
      for (const side of [1, -1] as const) {
        const s = side === 1 ? "R" : "L", grip = model.joints[`grip.${s}`];
        const blade = holdBlade(ctx, 1 as Entity, grip, "sword", 0);
        const p: PersonDrawing = { ...newPerson(), model, look: DEFAULT_LOOK, bladeSide: side, blade };
        const frame = (action: "none" | "block", way: Way | null, swing: SwingData | null, alpha: number,
          what: string) => {
          p.pose = personPose(playerDoing(swing ? "attack" : action, 1, way === "stab" ? null : way), { swing },
            MOTIONS.melee, { ...moment, side, alpha, guard: "one" });
          for (const name of POSED_JOINTS) {
            model.joints[name].rotation.set(p.pose.joints[name].x, p.pose.joints[name].y, p.pose.joints[name].z);
          }
          restShoulders(p);
          holdInView(p, view, 1, 1 / PER_SEC);
          noteArm(worst, model.joints, s, `${side} ${what}`);
        };
        const hold = (action: "none" | "block", way: Way | null, time: number) => {
          for (let i = 0; i < time * PER_SEC; i++) frame(action, way, null, 1, `${action} ${way}`);
        };
        for (const attack of ["light", "heavy"] as const) {
          for (const way of WAYS) {
            for (const from of ["none", "block"] as const) {
              const guardWay = way === "stab" ? null : way;
              hold(from, from === "block" ? "rl" : guardWay, 0.4);
              const sw = swingAt(attack, way, 0);
              for (let i = 0; i < sw.endAt * FIXED_DT * PER_SEC; i++) {
                const clock = i / PER_SEC / FIXED_DT;
                sw.step = Math.floor(clock) + 1;
                frame("none", way, sw, clock % 1, `${attack} ${way} after ${from}, step ${sw.step}`);
              }
              hold("none", guardWay, 0.3);
            }
          }
        }
        blade.root.dispose();
      }
      scene.dispose();
      within(worst, `first person, ${motionName(clips)}`);
    }
  });
});

type Entity = Parameters<typeof holdBlade>[1];


describe("the Kobold swordsman's sword arm bends only as a real arm can", () => {
  afterEach(() => setMotionClips(true));

  function noteKobold(w: Worst, m: KoboldModel, what: string): void {
    const arm = m.swordArm, elbow = arm.elbow.position.clone(), hand = arm.hand.position.clone();
    const shoulder = arm.upper.position.scale(2).subtract(elbow);
    const blade = Vector3.Up().applyRotationQuaternion(arm.hand.rotationQuaternion!);
    note(w, shoulder, elbow, hand, blade, what);
  }

  const KOBOLDS = {
    swordsman: [SWORDSMAN_BUILD, "kobold-blade", 0], greatsword: [GREATSWORD_BUILD, "kobold-greatsword", 1],
  } as const;

  function kobold(who: keyof typeof KOBOLDS, motions: readonly boolean[]): void {
    const [build, weapon, onGrip] = KOBOLDS[who];
    for (const clips of motions) {
      setMotionClips(clips);
      const scene = new Scene(new NullEngine()), ctx = { scene, sky } as never, look = WEAPON_LOOKS[weapon];
      const m = buildKobold(ctx, 1, new TransformNode("kobold", scene), { radius: 0.5 } as never, 0, look, 0.8, build);
      const motion = MOTIONS.melee, held = motion.held(wayCut("tb", true)), worst = newWorst();
      const check = (what: string, state: EnemyState, t: number, k: number, swing: SwingData | null, raised = 0) => {
        const p = koboldPose(state, t, k, wayCut(swing?.way ?? "tb", true), motion, swing && strokeOf(swing), held,
          swing?.attack === "heavy", { kind: "one", raised }, onGrip);
        const clip = swing && SWINGING.includes(state) ? grippedClipPose(swing, 1, 1, onGrip) : null;
        if (clip && swing) koboldFromClip(p, clip, m, swing.way, onGrip);
        m.hips.rotation.y = p.hipTwist;
        m.chest.rotation.set(p.bend, p.twist, 0);
        m.model.rotation.set(p.lean, 0, p.roll);
        m.swordArm.hand.rotationQuaternion = holdingOf(p.blade, p.edge, new Quaternion());
        reachKobold(m, p.hand, p.offHand, look, onGrip * (1 - raised));
        noteKobold(worst, m, what);
      };
      check("on guard", "approach", 0.5, 0.5, null);
      for (const raised of [0.5, 1]) check(`blocking ${raised}`, "approach", 0.5, 0.5, null, raised);
      for (const attack of ["light", "heavy"] as const) {
        for (const way of WAYS) {
          for (const s of swingSteps(attack, way)) {
            const what = `${attack} ${way} step ${s.step}`;
            const t = s.step * FIXED_DT;
            check(what, s.step < s.liveUntil ? "weapon" : "weaponRecover", t, Math.min(1, s.step / s.endAt), s);
            if (s.step < s.driveAt) check(`${what}, its tell`, "weaponWindup", t, s.step / s.driveAt, s);
          }
        }
      }
      scene.dispose();
      within(worst, `the Kobold ${who}, ${motionName(clips)}`);
    }
  }

  test("on guard, blocking and every swing, its tell too, clips or code", () => kobold("swordsman", CLIPS));
  test("a two-handed Kobold, on guard, blocking and every swing, its tell too", () => kobold("greatsword", [true]));
  // Its wind-up in the old motion keeps the hand back for the other hand to reach, while the blade swings on round.
  test("a two-handed Kobold in the old motion (?motion=code)", {
    todo: "its heavy wind-up bends the wrist about 171° (open: see the clips-all PR)",
  }, () => kobold("greatsword", [false]));
});

