import { test } from "node:test";
import { WAYS } from "@infinite-tower/shared";
import { swingAt } from "./fixtures/swings.js";
test("s", () => { for (const a of ["light", "heavy"] as const) for (const w of WAYS) { const s = swingAt(a, w, 0); console.log(a, w, s.driveAt, s.liveAt, s.liveUntil, s.endAt); } });
