import { arena, BOAR, GIANT, KOBOLD, lookOf, ME, onFrame, toHead, type Kind, type Scene } from "./wallview.harness.js";

// Measures (not a test): the steepest look down, frames looking down past 45°, and frames with you or the foe off screen,
// round the arena's edge: settled, the foe swinging round you along the wall (the side swap), and you strafing along it.
const DEG = Math.PI / 180;
const down = (s: Scene) => Math.asin(-lookOf(s.view).y) / DEG;
const on = (s: Scene, p: { x: number; y: number; z: number }) => { const f = onFrame(s.view, p); return !!f && Math.abs(f.across) < 1 && Math.abs(f.up) < 1; };
function lost(s: Scene): boolean {
  const floor = s.me.y - ME.center, ff = s.foe.y - s.kind.center;
  return !on(s, { ...s.me, y: floor + ME.height }) || !on(s, { ...s.foe, y: ff + s.kind.height * 0.6 }) || !on(s, { ...s.foe, y: ff + s.kind.height });
}
type Res = { worst: number; steep: number; lostRun: number; lost: number; minHead: number; what: string };
const agg: Record<string, Res> = {};
function note(_key: string, s: Scene, st: { worst: number; steep: number; run: number; lostRun: number; lost: number; minHead: number }) {
  const d = down(s); st.worst = Math.max(st.worst, d); if (d > 45) st.steep++;
  if (lost(s)) { st.run++; st.lost++; st.lostRun = Math.max(st.lostRun, st.run); } else st.run = 0;
  st.minHead = Math.min(st.minHead, toHead(s.view.eye, s.me));
}
function fin(key: string, what: string, st: { worst: number; steep: number; lostRun: number; lost: number; minHead: number }) {
  const a = agg[key];
  if (!a || st.worst > a.worst) agg[key] = { worst: st.worst, steep: Math.max(st.steep, a?.steep ?? 0), lostRun: Math.max(st.lostRun, a?.lostRun ?? 0), lost: Math.max(st.lost, a?.lost ?? 0), minHead: Math.min(st.minHead, a?.minHead ?? 9), what };
  else { a.steep = Math.max(a.steep, st.steep); a.lostRun = Math.max(a.lostRun, st.lostRun); a.lost = Math.max(a.lost, st.lost); a.minHead = Math.min(a.minHead, st.minHead); }
}
const kinds: [string, Kind, number[]][] = [["kobold", KOBOLD, [1, 1.5, 2, 3, 5, 8]], ["boar", BOAR, [1.5, 2, 3, 5, 8]], ["giant", GIANT, [3, 4, 6, 8]]];
const fresh = () => ({ worst: -90, steep: 0, run: 0, lostRun: 0, lost: 0, minHead: 9 });
for (const [name, kind, foes] of kinds) for (const foeM of foes) for (const wallM of [0.36, 1, 2]) for (let k = 0; k < 6; k++) {
  const a = (k / 6) * 2 * Math.PI + 0.1;
  for (const dir of [1, -1]) {
    // The foe swings round you from one side along the wall to the other in 1 s (it sidesteps round you: the eye swaps sides).
    const s = arena(kind); s.place(a, wallM, foeM, -dir * 70 * DEG);
    for (let i = 0; i < 240; i++) s.frame();
    const st = fresh();
    for (let i = 0; i <= 150; i++) { s.place(a, wallM, foeM, dir * Math.min(1, i / 60) * 140 * DEG - dir * 70 * DEG); s.frame(); note("swing", s, st); }
    fin(`${name} swing w${wallM}`, `${foeM}m wall${wallM} k${k} dir${dir}`, st);
    // You strafe 3 m along the wall, the foe standing.
    const t = arena(kind); t.place(a, wallM, foeM, 0);
    const foe0 = { ...t.foe }; for (let i = 0; i < 240; i++) t.frame();
    const st2 = fresh(), out = 16 - wallM;
    for (let i = 0; i <= 150; i++) { const b = a + (dir * Math.min(1, i / 90) * 3) / out; Object.assign(t.me, { x: Math.sin(b) * out, z: Math.cos(b) * out }); Object.assign(t.foe, foe0); t.frame(); note("strafe", t, st2); }
    fin(`${name} strafe w${wallM}`, `${foeM}m wall${wallM} k${k} dir${dir}`, st2);
  }
  for (const side of [-70, -40, -20, 0, 20, 40, 70]) {
    const s = arena(kind); s.place(a, wallM, foeM, side * DEG);
    for (let i = 0; i < 240; i++) s.frame();
    const st = fresh(); for (let i = 0; i < 60; i++) { s.frame(); note("still", s, st); }
    fin(`${name} still`, `${foeM}m wall${wallM} k${k} side${side}`, st);
  }
}
for (const [k, r] of Object.entries(agg)) console.log(k.padEnd(14), `worst ${r.worst.toFixed(1)}°`, `steep>45 ${r.steep}f`, `lostRun ${r.lostRun}f lost ${r.lost}f`, `head ${r.minHead.toFixed(2)}m`, `(${r.what})`);
