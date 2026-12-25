import { specials } from "../../../fixtures/drawnPath.js";
import { drawnPathTest } from "../../../fixtures/drawnPathTests.js";

drawnPathTest("in bursts and charged swings", "special", (["one", "two", "shield", "dual"] as const).flatMap(specials));
