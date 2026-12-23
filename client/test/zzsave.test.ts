import { writeFileSync } from "node:fs";
import { test } from "node:test";
import { handsAt } from "./fixtures/bladePath.js";
test("save", () => { writeFileSync(process.env.OUT!, JSON.stringify(handsAt(false))); });
