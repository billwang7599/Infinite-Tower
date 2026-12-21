import {
  releaseTime, skillCost, skillOf, wordKind, type Rejection, type Word, type WordKind,
} from "@infinite-tower/shared";
import { type ReactNode, useRef, useState } from "react";
import type { Actions } from "../../core/actions.js";
import { NO_FOCUS } from "../components/noFocus.js";
import { TEXT_INPUT } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import {
  addWord, back, choices, KINDS, kindOpen, numbered, openKind, pickNumber, wordTitle, type ChantState,
} from "./chant.js";

// The squares on the chant's carousel: full size in the skillbook, small in a fight's compact panel.
const SQUARE = { full: 76, compact: 40 } as const;
const GAP_PX = 12;
const PICKS = ["pick1", "pick2", "pick3", "pick4", "pick5", "pick6", "pick7", "pick8", "pick9"] as const;

const KIND_LOOK: Record<WordKind, { border: string; fill: string; text: string }> = {
  form: { border: "border-cinnabar/80", fill: "bg-cinnabar/15", text: "text-cinnabar" },
  element: { border: "border-verdigris/70", fill: "bg-verdigris/15", text: "text-verdigris" },
  modifier: { border: "border-bone/60", fill: "bg-bone/12", text: "text-bone" },
};
const KIND_NAME: Record<WordKind, string> = { form: "Form", element: "Element", modifier: "Modifier" };
const WHY: Record<Rejection, string> = {
  "not-learned": "not learned", "no-chaining": "chaining needs a second Form", repeated: "already in",
  opposite: "its opposite is in", "doesnt-fit": "doesn't fit this Form",
};

interface BuilderProps {
  chant: ChantState;
  known: ReadonlySet<Word>;
  input: Actions;
  change: (chant: ChantState) => void;
  busy?: boolean;
  /** A fight's panel: small squares, words in rows, the search beside the carousel, reasons only on hover. */
  compact?: boolean;
  /** The compact panel's own button (Release), at the end of the carousel's row. */
  beside?: ReactNode;
}

export function SkillBuilder({ chant, known, input, change, busy = false, compact = false, beside }: BuilderProps) {
  const squarePx = compact ? SQUARE.compact : SQUARE.full, stepPx = squarePx + GAP_PX;
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const { words } = chant;
  const skill = skillOf(words);
  const searching = query.trim() !== "";
  const keyed = numbered(chant, known, query);
  const next = chant.kind ? [chant.kind] : KINDS.filter((kind) => kindOpen(words, known, kind));
  const nextLook = chant.kind
    ? `${KIND_LOOK[chant.kind].border} ${KIND_LOOK[chant.kind].text}` : "border-bone/50 text-bone/60";

  const apply = (to: ChantState) => {
    if (busy || to === chant) return;
    change(to);
    if (to.words === words) return;
    setQuery("");
    search.current?.blur();
  };

  useAction(input, [...PICKS, "undoWord", "findWord"], (action) => {
    if (action === "findWord") search.current?.focus();
    else if (action === "undoWord") {
      if (query !== "" && document.activeElement === search.current) return false;
      apply(back(chant));
    } else apply(pickNumber(chant, PICKS.indexOf(action) + 1, known, query));
  });

  // In the compact panel the search sits beside the carousel, still the form's (Enter adds the first match).
  const searchBox = (
    <input
      ref={search} id="skill-search" form="skill-form" placeholder="Search words" value={query}
      className={compact ? `${TEXT_INPUT} w-40 shrink-0 py-1! text-sm!` : TEXT_INPUT}
      autoComplete="off" spellCheck={false} disabled={busy} onChange={(e) => setQuery(e.target.value)}
    />
  );

  return (
    <div className={`flex flex-col items-center ${compact ? "gap-1.5" : "gap-4"}`}>
      <div className={compact ? "flex w-full items-center gap-3" : "contents"}>
        <div className={`relative w-full overflow-hidden ${compact ? "h-12" : "h-24"}`}>
          <ol
            className={
              `absolute left-1/2 flex gap-3 transition-transform duration-200 ease-out ${compact ? "top-1" : "top-2"}`
            }
            style={{ transform: `translateX(${-(words.length * stepPx + squarePx / 2)}px)` }}
          >
            {words.map((word, i) => {
              const look = KIND_LOOK[wordKind(word)];
              return (
                <li
                  key={i} data-word={word}
                  className={`relative flex shrink-0 flex-col items-center justify-center border-2 bg-pit/50 ${
                    look.border} ${look.fill} ${i < words.length - 3 ? "opacity-40" : ""}`}
                  style={{ width: squarePx, height: squarePx }}
                >
                  {i > 0 && wordKind(word) === "form" && (
                    <span aria-label="next segment" className="absolute top-1/2 -left-3 -translate-y-1/2 text-cinnabar">
                      ⛓
                    </span>
                  )}
                  <span className={compact ? "text-[11px] leading-tight" : "text-sm"}>{wordTitle(word)}</span>
                  {!compact && (
                    <span className={`text-[10px] font-normal ${look.text}`}>{KIND_NAME[wordKind(word)]}</span>
                  )}
                </li>
              );
            })}
            <li
              className={
                "flex shrink-0 items-center justify-center border-2 border-dashed p-1 text-center leading-tight "
                + `${compact ? "text-[9px]" : "text-[11px]"} `
                + `font-normal ${nextLook}`
              }
              style={{ width: squarePx, height: squarePx }}
            >
              {next.map((kind) => KIND_NAME[kind]).join(" / ") || "—"}
            </li>
          </ol>
        </div>
        {compact && searchBox}
        {compact && beside}
      </div>

      <form
        id="skill-form" className={`flex w-full flex-col ${compact ? "gap-1.5" : "gap-3"}`}
        onSubmit={(e) => {
          e.preventDefault();
          const first = choices(words, known, query).find((c) => c.why === null);
          if (first) apply(addWord(chant, first.word, known));
        }}
      >
        {!compact && searchBox}
        <div id="skill-words" className={`grid grid-cols-3 gap-2 ${compact ? "" : "min-h-76"}`}>
          {KINDS.map((kind, k) => {
            const look = KIND_LOOK[kind];
            const chosen = chant.kind === kind;
            return (
              <section
                key={kind} aria-label={KIND_NAME[kind]}
                className={`flex flex-col gap-1 ${chant.kind && !chosen ? "opacity-50" : ""}`}
              >
                <button
                  type="button" {...NO_FOCUS} data-kind={kind} disabled={!kindOpen(words, known, kind) || busy}
                  onClick={() => {
                    setQuery("");
                    apply(openKind(chant, kind, known));
                  }}
                  className={
                    "flex cursor-pointer items-baseline gap-2 border-b-2 px-2 py-1 text-left "
                    + `disabled:cursor-default disabled:border-bone/15 disabled:opacity-35 ${look.border} ${
                      chosen ? look.fill : "enabled:hover:bg-bone/10"}`
                  }
                >
                  <span className={`w-3 text-xs tabular-nums ${look.text}`}>
                    {chant.kind === null && !searching ? k + 1 : ""}
                  </span>
                  <span className={`text-xs tracking-[0.22em] uppercase ${look.text}`}>{KIND_NAME[kind]}</span>
                </button>
                <ul className={compact ? "flex flex-wrap gap-1" : "flex flex-col gap-1"}>
                  {choices(words, known, query, kind).map(({ word, why }) => {
                    const n = keyed.findIndex((c) => c.word === word) + 1;
                    return (
                      <li key={word}>
                        <button
                          type="button" {...NO_FOCUS} data-word={word} disabled={why !== null || busy}
                          title={compact && why ? WHY[why] : undefined}
                          onClick={() => apply(addWord(chant, word, known))}
                          className={
                            "flex cursor-pointer flex-wrap items-baseline gap-x-2 bg-pit/40 text-left "
                            + `${compact ? "px-1.5 py-0.5 text-xs" : "w-full px-2 py-1 text-sm"} inset-ring`
                            + " inset-ring-bone/16 enabled:hover:bg-bone/10 "
                            + "disabled:cursor-default disabled:opacity-40"
                          }
                        >
                          <span className={`w-3 text-xs tabular-nums ${look.text}`}>{n > 0 && n <= 9 ? n : ""}</span>
                          <span>{wordTitle(word)}</span>
                          {why && !compact && <span className="ml-auto text-[10px] font-normal">{WHY[why]}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </form>

      <p id="skill-cost" className="text-xs font-normal text-bone/60 tabular-nums">
        {skill ? `${skillCost(skill)} stamina · ${releaseTime(skill).toFixed(1)} s to release` : "Pick a Form"}
      </p>
    </div>
  );
}
