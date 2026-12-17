import type { VolouxPreset } from "../types/voloux_preset.js";

export const validPresets: readonly VolouxPreset[] = [
  "flat",
  "elevated",
  "liquid-glass",
  "outlined",
  "soft",
  "neumorphic",
  "brutalist",
  "high-contrast",
  "claymorphic",
  "neo-brutalist",
  "bento",
  "frosted-acrylic",
  "skeuomorphic",
  "cyber-neon",
  "editorial",
  "terminal",
] as const;
