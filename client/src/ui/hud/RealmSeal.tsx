import type { CoreState } from "@infinite-tower/shared";
import { coreLight, REALM_LOOKS } from "../../gfx/core/light.js";

const SEAL = "inline-grid shrink-0 place-items-center font-seal font-semibold tracking-normal [text-shadow:none] "
  + "size-[17px] rounded-[2px] text-[11px]/none bg-cinnabar text-seal-ink inset-ring inset-ring-black/25";

export function RealmSeal({ core }: { core: CoreState | null }) {
  const glyph = core ? REALM_LOOKS[coreLight(core.steps).realm].glyph : "";
  if (!glyph) return null;
  return <span aria-hidden className={SEAL}>{glyph}</span>;
}
