/** Most keys one action can be bound to: the settings screen and the server's check agree on it. */
export const MAX_KEYS_PER_ACTION = 3;
/** The overworld camera looks north, east, south or west, saved as quarter turns right from north. */
export const OVERWORLD_CAMERA_ANGLES = 4;

/** How a fight is seen: close over the shoulder (the default) or first person. */
export const BATTLE_VIEWS = ["shoulder", "firstPerson"] as const;
export type BattleView = (typeof BATTLE_VIEWS)[number];

/** The settings screen's sliders; the server refuses a saved value off them. */
export const CAMERA_SENSITIVITY = { min: 0.25, max: 3, step: 0.05, default: 1 } as const;
export const FLICK_SENSITIVITY = { min: 0.5, max: 2, step: 0.05, default: 1 } as const;

/** The Graphics setting: a fixed quality tier, or auto (picked from the machine, stepped down when frames run long). */
export const QUALITY_TIERS = ["low", "medium", "high", "ultra"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];
export const QUALITY_CHOICES = ["auto", ...QUALITY_TIERS] as const;
export type QualityChoice = (typeof QUALITY_CHOICES)[number];
