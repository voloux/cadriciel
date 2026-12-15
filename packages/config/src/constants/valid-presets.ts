import type { VolouxPreset } from "../types/voloux-preset.js";

export const validPresets: readonly VolouxPreset[] = [
  "flat",
  "elevated",
  "liquid-glass",
  "outlined",
  "soft",
  "neumorphic",
  "brutalist",
  "high-contrast",
] as const;
