import { readFileSync } from "node:fs";
import { test } from "node:test";
import { handsAt } from "./fixtures/bladePath.js";
test("d", () => {
  const was = JSON.parse(readFileSync("client/test/fixtures/blade-path.json", "utf8"));
  for (const clear of [false, true]) {
    const now = handsAt(clear); let worst = 0, at = "", n = 0;
    now.forEach((h, i) => { const w = Math.max(...h.at.map((v, k) => Math.abs(v - was[i].at[k]))); if (w > 0.01) n++; if (w > worst) [worst, at] = [w, h.what]; });
    console.log("clear", clear, "moved", n, "worst", worst.toFixed(3), at);
  }
});
