import { test } from "node:test";
import { handsAt } from "./fixtures/bladePath.js";
test("r", () => { handsAt(false); console.log("MAX", (globalThis as any).__mx / (1.8 / 64)); });
