import type { DurationPreset } from "../types/duration-preset.js";

export const defaultDurationPresets: readonly DurationPreset[] = [
  { label: "5m", seconds: 300 },
  { label: "15m", seconds: 900 },
  { label: "30m", seconds: 1800 },
  { label: "1h", seconds: 3600 },
];
