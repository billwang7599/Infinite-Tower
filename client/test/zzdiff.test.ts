import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { test } from "node:test";
import { handsAt } from "./fixtures/bladePath.js";
test("diff", () => {
  const was = JSON.parse(gunzipSync(readFileSync("client/test/fixtures/blade-path.json.gz")).toString()).drawn;
  const now = handsAt(); const det: Record<string, string[]> = {}; let n = 0;
  now.forEach((h, i) => { const w = Math.max(...h.at.map((v, k) => Math.abs(v - was[i].at[k]))); if (w > 0.01) { n++; const t = h.what.split(" "); (det[t.slice(0, -1).join(" ")] ??= []).push(t.at(-1) + ":" + Math.round(w * 100)); } });
  console.log("MOVED", n, "of", now.length); for (const [g, v] of Object.entries(det)) if (g.startsWith("1 ")) console.log("D", g, v.join(" "));
});
