/**
 * A new player making their character, on the white the enter sequence flashes into (under the title, so the title's
 * white clears onto it). The System greets them, then the panel; Yes sends it to the server, and once it's saved the
 * System says goodbye and the white clears off the world. Nothing is saved until Yes. A character from before hair was
 * a choice comes here once too, asked only for that.
 */
import { CHARACTER_NAME_RULES } from "@infinite-tower/shared";
import { useEffect, useReducer, useState } from "react";
import type { MenuAction } from "../../../settings/bindings.js";
import { useAction } from "../../components/useAction.js";
import { useGame } from "../../context.js";
import { inWorld, type Asked } from "../../state.js";
import { useStore } from "../../useStore.js";
import { useReducedMotion } from "../title/useSequence.js";
import {
  CONFIRM, CONFIRM_NO, CONFIRM_YES, farewell, GREETING, HAIR_CONFIRM, HAIR_GREETING, HAIR_PROMPT, hairFarewell,
  MAKE_PROMPT,
} from "./lines.js";
import { CharacterMaker } from "./CharacterMaker.js";
import { characterOf, FIRST_CHOICES, hairOf, rowsFor } from "./options.js";
import { nextScene, sceneOf, type Scene } from "./scene.js";
import { SoulFigure } from "./SoulFigure.js";
import { creationScale } from "./styles.js";
import { SystemWindow } from "./SystemWindow.js";
import { useTyped } from "./useTyped.js";
import { useWindowSize } from "./useWindowSize.js";

/** Yes / Not yet. */
const CHOICE_ACTIONS: readonly MenuAction<"creation">[] = ["menuLeft", "menuRight", "menuUp", "menuDown"];
/** The server answers a valid character at once; no answer by then means it refused it. */
const SAVE_TIMEOUT_MS = 5000;
/** The farewell goes on by itself this long after it's typed. */
const FAREWELL_HOLD_MS = 1600;
/** Out: what's on the white fades, then the white. */
const CONTENT_OUT_MS = { moving: 450, still: 150 };
const OUT_MS = { moving: 1300, still: 300 };

export function CreationScreen() {
  const { open, ask } = useStore(useGame().ui.creation, (s) => s);
  return open ? <Creation ask={ask} /> : null;
}

const LINES: Record<Asked, { greeting: readonly string[]; prompt: string; confirm: string; farewell: (name: string) => string }> = {
  character: { greeting: GREETING, prompt: MAKE_PROMPT, confirm: CONFIRM, farewell },
  hair: { greeting: HAIR_GREETING, prompt: HAIR_PROMPT, confirm: HAIR_CONFIRM, farewell: hairFarewell },
};

function Creation({ ask }: { ask: Asked }) {
  const { ui, input, actions } = useGame();
  const { you, title, closeCreation: close } = ui;
  // The title has cleared off this screen.
  const active = inWorld(useStore(ui.screen, (s) => s.mode), useStore(title, (s) => s.phase));
  const username = useStore(title, (s) => s.username);
  const character = useStore(you, (s) => s.character);
  const saved = character?.hair !== undefined;
  const still = useReducedMotion();
  const motion = still ? "still" : "moving";
  const [scene, dispatch] = useReducer(nextScene, LINES[ask].greeting.length, sceneOf);
  // Usernames may have "_", names may not: "sir_boar" suggests "sir boar".
  const [typedName, setName] = useState(() => (username ?? "").replaceAll("_", " ").slice(0, CHARACTER_NAME_RULES.max));
  const name = ask === "hair" ? character?.name ?? "" : typedName;
  const [choices, setChoices] = useState(FIRST_CHOICES);
  // Asked only for hair, they already are one.
  const gender = (ask === "hair" && character?.gender) || choices.gender;
  const [nameError, setNameError] = useState<string | null>(null);
  const [answer, setAnswer] = useState(0);

  const zoom = creationScale(useWindowSize());
  const { step } = scene;
  const text = lineFor(ask, scene, name.trim());
  const typed = useTyped(text, still);
  const goOn = () => (typed.done ? dispatch({ type: "advance" }) : typed.finish());

  useEffect(() => {
    if (step === "saving" && saved) dispatch({ type: "saved" });
  }, [step, saved]);
  useEffect(() => {
    if (step !== "saving") return;
    const timer = setTimeout(() => dispatch({ type: "timedOut" }), SAVE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [step]);
  useEffect(() => {
    if (step !== "farewell" || !typed.done) return;
    const timer = setTimeout(() => dispatch({ type: "advance" }), FAREWELL_HOLD_MS);
    return () => clearTimeout(timer);
  }, [step, typed.done]);
  useEffect(() => {
    if (step !== "out") return;
    const timer = setTimeout(close, CONTENT_OUT_MS[motion] + OUT_MS[motion]);
    return () => clearTimeout(timer);
  }, [step, motion, close]);

  const begin = () => {
    const trimmed = name.trim();
    // The input's own checks count leading / trailing spaces; the server trims them.
    const { min, pattern, allowed } = CHARACTER_NAME_RULES;
    const problem = ask === "hair" ? null
      : trimmed.length < min ? `Names need at least ${min} letters.`
      : !new RegExp(pattern).test(trimmed) ? `Names use ${allowed} only.`
      : null;
    setNameError(problem);
    if (problem) return;
    setAnswer(0);
    dispatch({ type: "begin" });
  };
  const respond = (yes: boolean) => {
    if (yes) {
      actions.request(ask === "hair" ? { t: "hair", hair: hairOf(choices) } : { t: "character", character: characterOf(name, choices) });
    }
    dispatch({ type: "answer", yes });
  };

  useAction(input, ["goBack", "confirm", "goOn", ...CHOICE_ACTIONS], (action, repeat) => {
    if (step === "make") return action === "goBack";
    const goesOn = (action === "confirm" || action === "goOn") && !repeat;
    if (step === "greet" || step === "farewell") {
      if (goesOn) goOn();
    } else if (step === "confirm") {
      if (action === "goBack") respond(false);
      else if (!typed.done) {
        if (goesOn) typed.finish();
      } else if (CHOICE_ACTIONS.includes(action)) setAnswer((a) => 1 - a);
      else if (goesOn) respond(answer === 0);
    }
  });

  const making = step === "make" || step === "confirm" || step === "saving";
  const greeting = step === "greet";
  const out = step === "out";
  const system = (
    <SystemWindow
      key={greeting ? "greet" : "after"} typed={typed} className={greeting ? "w-[min(620px,88vw)]" : ""}
      goesOn={greeting || step === "farewell"} onClick={greeting || step === "farewell" ? goOn : undefined}
      choices={step === "confirm"
        ? { labels: [CONFIRM_YES, CONFIRM_NO], picked: answer, pick: (i) => respond(i === 0) }
        : undefined}
    />
  );
  // Out: what's on the white fades first, then the white clears off the world.
  return (
    <div
      id="creation-screen" data-step={active ? step : "waiting"}
      className={`fixed inset-0 overflow-hidden bg-white select-none ${
        out ? "animate-white-in [animation-direction:reverse]" : ""
      }`}
      style={out ? { animationDuration: `${OUT_MS[motion]}ms`, animationDelay: `${CONTENT_OUT_MS[motion]}ms` }
        : undefined}
    >
      <div className="absolute inset-0 bg-radial from-white from-40% to-[#e6e8ee]" />
      {active && greeting && (
        <div className="absolute inset-0 flex items-center justify-center"><div style={{ zoom }}>{system}</div></div>
      )}
      {active && !greeting && (
        <div
          className={`absolute inset-0 flex items-center justify-center px-8 transition-opacity ${
            out ? "opacity-0" : ""
          }`}
          style={{ transitionDuration: `${CONTENT_OUT_MS[motion]}ms` }}
        >
          <div className="flex w-[960px] shrink-0 flex-col items-center gap-6" style={{ zoom }}>
            <div className="animate-rise motion-reduce:animate-none">
              <SoulFigure character={{ name, gender, hair: hairOf(choices) }} still={still} zoom={zoom} />
            </div>
            {/* One row under the soul, as tall as each other. The maker stays (faded) after Yes, so nothing jumps. */}
            <div className="grid w-full grid-cols-2 gap-5">
              {system}
              <CharacterMaker
                naming={ask === "hair" ? null : { name, setName: (n) => { setName(n); setNameError(null); } }}
                rows={rowsFor(ask)} choices={choices} setChoices={setChoices} begin={begin}
                error={nameError ?? scene.error} enabled={step === "make"} shown={making} input={input}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** What the System says at each step. */
function lineFor(ask: Asked, scene: Scene, name: string): string {
  const lines = LINES[ask];
  switch (scene.step) {
    case "greet": return lines.greeting[scene.line]!;
    case "make": return lines.prompt;
    case "confirm": case "saving": return lines.confirm;
    case "farewell": case "out": return lines.farewell(name);
  }
}
