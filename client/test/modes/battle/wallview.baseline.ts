// Writes camera.wallview.baseline.json from the camera as it is: `npx tsx client/test/modes/battle/wallview.baseline.ts`.
import { writeFileSync } from "node:fs";
import { record, UNCHANGED } from "./wallview.scenes.js";

const out = Object.fromEntries(UNCHANGED.map((s) => [s.name, record(s)]));
writeFileSync(new URL("./camera.wallview.baseline.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
