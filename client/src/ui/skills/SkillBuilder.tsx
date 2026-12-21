import { releaseTime, skillCost, skillOf, wordKind, type Word } from "@infinite-tower/shared";
import { type ReactNode, useRef, useState } from "react";
import type { Actions } from "../../core/actions.js";
import { NO_FOCUS } from "../components/noFocus.js";
import { TEXT_INPUT } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import {
  addWord, back, choices, KINDS, kindOpen, numbered, openKind, pickNumber, wordTitle, type ChantState,
} from "./chant.js";
import { CHIP, COLUMNS, GAP_PX, KIND_LOOK, KIND_NAME, PICKS, TILE, WHY } from "./builderLook.js";
import { CHANT_SIZES } from "./chantLayout.js";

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
  const tile = compact ? TILE.compact : TILE.full, stepPx = tile.width + GAP_PX;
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
      className={compact ? `${TEXT_INPUT} w-32 shrink-0 py-1! text-sm!` : TEXT_INPUT}
      autoComplete="off" spellCheck={false} disabled={busy} onChange={(e) => setQuery(e.target.value)}
    />
  );

  const cost = (
    <p
      id="skill-cost"
      className={`font-normal text-bone/60 tabular-nums ${compact ? "w-20 shrink-0 text-[10px] leading-3" : "text-xs"}`}
    >
      {skill ? `${skillCost(skill)} stamina${compact ? "" : " · "}` : "Pick a Form"}
      {skill && compact && <br />}
      {skill && `${releaseTime(skill).toFixed(1)} s to release`}
    </p>
  );

  return (
    <div className="flex flex-col items-center" style={{ rowGap: compact ? CHANT_SIZES.topGapPx : 16 }}>
      <div
        className={compact ? "flex w-full items-center gap-3" : "contents"}
        style={compact ? { height: CHANT_SIZES.topRowPx } : undefined}
      >
        <div className="relative h-full w-full overflow-hidden" style={{ minHeight: compact ? undefined : 96 }}>
          <ol
            className="absolute top-1/2 left-1/2 flex gap-3 transition-transform duration-200 ease-out"
            style={{ transform: `translate(${-(words.length * stepPx + tile.width / 2)}px, -50%)` }}
          >
            {words.map((word, i) => {
              const look = KIND_LOOK[wordKind(word)];
              return (
                <li
                  key={i} data-word={word}
                  className={`relative flex shrink-0 flex-col items-center justify-center border-2 bg-pit/50 ${
                    look.border} ${look.fill} ${i < words.length - 3 ? "opacity-40" : ""}`}
                  style={tile}
                >
                  {i > 0 && wordKind(word) === "form" && (
                    <span aria-label="next segment" className="absolute top-1/2 -left-3 -translate-y-1/2 text-cinnabar">
                      ⛓
                    </span>
                  )}
                  <span className={compact ? "text-[11px] leading-none" : "text-sm"}>{wordTitle(word)}</span>
                  {!compact && (
                    <span className={`text-[10px] font-normal ${look.text}`}>{KIND_NAME[wordKind(word)]}</span>
                  )}
                </li>
              );
            })}
            <li
              className={
                "flex shrink-0 items-center justify-center border-2 border-dashed p-1 text-center leading-tight "
                + `${compact ? "px-1.5 text-[9px] whitespace-nowrap" : "text-[11px]"} `
                + `font-normal ${nextLook}`
              }
              style={compact ? { minWidth: tile.width, height: tile.height } : tile}
            >
              {next.map((kind) => KIND_NAME[kind]).join(" / ") || "—"}
            </li>
          </ol>
        </div>
        {compact && searchBox}
        {compact && cost}
        {compact && beside}
      </div>

      <form
        id="skill-form" className={`flex w-full flex-col ${compact ? "" : "gap-3"}`}
        onSubmit={(e) => {
          e.preventDefault();
          const first = choices(words, known, query).find((c) => c.why === null);
          if (first) apply(addWord(chant, first.word, known));
        }}
      >
        {!compact && searchBox}
        <div
          id="skill-words" className={compact ? "grid gap-x-2" : "grid min-h-76 grid-cols-3 gap-2"}
          style={compact ? { gridTemplateColumns: COLUMNS, columnGap: CHANT_SIZES.columnGapPx } : undefined}
        >
          {KINDS.map((kind, k) => {
            const look = KIND_LOOK[kind];
            const chosen = chant.kind === kind;
            return (
              <section
                key={kind} aria-label={KIND_NAME[kind]}
                className={`flex ${compact ? "flex-wrap content-start" : "flex-col gap-1"} ${
                  chant.kind && !chosen ? "opacity-50" : ""}`}
                style={compact ? { gap: CHANT_SIZES.chipGapPx } : undefined}
              >
                <button
                  type="button" {...NO_FOCUS} data-kind={kind} disabled={!kindOpen(words, known, kind) || busy}
                  onClick={() => {
                    setQuery("");
                    apply(openKind(chant, kind, known));
                  }}
                  style={compact ? { width: CHANT_SIZES.labelWidthPx, height: CHIP.height } : undefined}
                  className={
                    `flex cursor-pointer items-baseline border-b-2 text-left ${compact ? "gap-1 px-1" : "gap-2 px-2 py-1"}`
                    + ` `
                    + `disabled:cursor-default disabled:border-bone/15 disabled:opacity-35 ${look.border} ${
                      chosen ? look.fill : "enabled:hover:bg-bone/10"}`
                  }
                >
                  <span className={`tabular-nums ${compact ? "w-2.5 text-[10px]" : "w-3 text-xs"} ${look.text}`}>
                    {chant.kind === null && !searching ? k + 1 : ""}
                  </span>
                  <span
                    className={`uppercase ${compact ? "text-[10px] tracking-[0.12em]" : "text-xs tracking-[0.22em]"} ${
                      look.text}`}
                  >
                    {KIND_NAME[kind]}
                  </span>
                </button>
                <ul className={compact ? "contents" : "flex flex-col gap-1"}>
                  {choices(words, known, query, kind).map(({ word, why }) => {
                    const n = keyed.findIndex((c) => c.word === word) + 1;
                    return (
                      <li key={word}>
                        <button
                          type="button" {...NO_FOCUS} data-word={word} disabled={why !== null || busy}
                          title={compact && why ? WHY[why] : undefined} style={compact ? CHIP : undefined}
                          onClick={() => apply(addWord(chant, word, known))}
                          className={
                            "flex cursor-pointer items-baseline bg-pit/40 text-left "
                            + `${compact
                              ? "gap-x-1 overflow-hidden px-1 text-[11px] leading-[18px] whitespace-nowrap"
                              : "w-full flex-wrap gap-x-2 px-2 py-1 text-sm"} inset-ring`
                            + " inset-ring-bone/16 enabled:hover:bg-bone/10 "
                            + "disabled:cursor-default disabled:opacity-40"
                          }
                        >
                          <span className={`shrink-0 tabular-nums ${compact ? "w-2.5 text-[10px]" : "w-3 text-xs"} ${
                            look.text}`}
                          >
                            {n > 0 && n <= 9 ? n : ""}
                          </span>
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

      {!compact && cost}
    </div>
  );
}
