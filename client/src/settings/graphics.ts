/** The Graphics setting: auto or a fixed quality tier (visuals/quality.ts owns what a tier means). */
import { QUALITY_CHOICES, type QualityChoice, type SavedSettings } from "@infinite-tower/shared";
import { Store } from "../ui/store.js";

type SavedGraphics = SavedSettings["graphics"];

interface GraphicsPrefs {
  quality: QualityChoice;
}

const QUALITY_DEFAULT: QualityChoice = "auto";

export class GraphicsSettings extends Store<GraphicsPrefs> {
  constructor() {
    super({ quality: QUALITY_DEFAULT });
  }

  /** Anything unreadable falls back to auto. */
  restore(saved: SavedGraphics): void {
    this.set({ quality: QUALITY_CHOICES.find((choice) => choice === saved?.quality) ?? QUALITY_DEFAULT });
  }

  toSaved(): NonNullable<SavedGraphics> {
    const { quality } = this.get();
    return quality === QUALITY_DEFAULT ? {} : { quality };
  }

  setQuality(quality: QualityChoice): void {
    this.set({ quality });
  }
}
