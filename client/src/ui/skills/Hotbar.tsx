import { useGame } from "../context.js";
import { keyName } from "../keyNames.js";
import { useStore } from "../useStore.js";
import { skillText } from "./chant.js";

const PAGE_KEYS = ["skill1", "skill2", "skill3", "skill4"] as const;

export function Hotbar() {
  const { ui: { skills }, settings: { bindings } } = useGame();
  const book = useStore(skills, (s) => s.book);
  const keys = useStore(bindings, (s) => s.battle);
  if (!book.some(Boolean)) return null; // nothing written yet: four empty slots would only crowd the fight
  return (
    <ol id="hotbar" className="absolute bottom-65 left-4 flex flex-col gap-1.5">
      {book.map((written, page) => (
        <li
          key={page} data-page={page}
          className={`flex w-32 flex-col border-l-3 bg-stone/80 py-1 pr-2 pl-2 inset-ring inset-ring-bone/16 ${
            written ? "border-bone/35" : "border-bone/15 opacity-55"
          }`}
        >
          <span className="text-xs text-verdigris">{keyName(keys[PAGE_KEYS[page]!][0] ?? "")}</span>
          <span className="line-clamp-2 text-[11px]/tight font-normal">{written ? skillText(written) : "—"}</span>
        </li>
      ))}
    </ol>
  );
}
