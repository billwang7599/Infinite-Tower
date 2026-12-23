import { test } from "node:test";
import { NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { PLAYER_LOOK } from "@infinite-tower/shared";
import { CAMERA_VIEWS } from "../src/modes/battle/camera.js";
import { headBall, headMeshes, headSeenGoal } from "../src/visuals/battle/selfFade.js";
import { buildPerson, personBuild } from "../src/visuals/battle/person/model.js";
import { wearOf } from "../src/visuals/battle/person/body.js";
import { settledView } from "./fixtures/readFoe.js";

test("probe", () => {
  const scene = new Scene(new NullEngine()), sky = { castShadows: () => {} };
  for (const h of [1.7, 1.1]) for (const gap of [1.3, 1.7, 2.2, 2.8, 3.3]) {
    const view = settledView(CAMERA_VIEWS.close, gap);
    const node = new TransformNode("me", scene); node.position.set(0, 0.7, -gap);
    const me = buildPerson({ scene, sky } as never, 2, node, personBuild(PLAYER_LOOK), wearOf({} as never));
    const ball = headBall(headMeshes(me.meshes, me.joints))!;
    const g = headSeenGoal(view.eye, ball.at, ball.radiusM, { at: { x: 0, y: 0, z: 0 }, heightM: h, radiusM: 0.85, reachM: 2.8 });
    const H=ball.at, r=ball.radiusM, E=view.eye; const cols:string[]=[];
    for (const side of [-1,0,1]) { const row:string[]=[]; for (const sh of [0.3,0.5,0.7,0.9]) {
      const P={x:side*0.85,y:h*sh,z:0}; const l={x:P.x-E.x,y:P.y-E.y,z:P.z-E.z}; const L2=l.x*l.x+l.y*l.y+l.z*l.z;
      const t=((H.x-E.x)*l.x+(H.y-E.y)*l.y+(H.z-E.z)*l.z)/L2; const m=Math.hypot(H.x-E.x-l.x*t,H.y-E.y-l.y*t,H.z-E.z-l.z*t)-r; row.push(m.toFixed(2)); } cols.push(row.join("/")); }
    console.log("   cols L/C/R", cols.join("  "));
    console.log(h, gap, "eye", Object.values(view.eye).map((v) => v.toFixed(2)).join(","), "head", Object.values(ball.at).map((v) => v.toFixed(2)).join(","), ball.radiusM.toFixed(2), "seen", g.toFixed(2));
    node.dispose();
  }
});
