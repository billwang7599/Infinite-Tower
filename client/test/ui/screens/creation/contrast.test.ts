import assert from "node:assert/strict";
import { test } from "node:test";
import { BUTTON, CAPS, SHEET } from "../../../../src/ui/screens/creation/styles.js";
import { contrast } from "../../../fixtures/contrast.js";

/** WCAG AA for small text, at the screen's palest and at its shaded corners. */
const READABLE = 4.5;
const PAGE = ["#ffffff", "#e6e8ee"];

test("the creation screen's labels, buttons and errors read on its white", () => {
  for (const page of PAGE) {
    for (const [name, text, backing] of [["a label", CAPS, SHEET], ["an error", "text-ink-error", SHEET],
      ["the System's words", "text-ink", SHEET], ["Begin", BUTTON.primary, BUTTON.primary], ["Not yet", BUTTON.plain, BUTTON.plain],
    ] as const) {
      const c = contrast(text, backing, page);
      assert.ok(c >= READABLE, `${name}: ${c.toFixed(1)} on ${page}`);
    }
  }
});
