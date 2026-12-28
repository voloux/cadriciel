export const videoPlayerDefaults = {
  skipSeconds: 10,
  volumeStep: 0.1,
  fallbackDurationSec: 120,
  buttonSize: 32,
  iconSize: 16,
  volumeWidth: 64,
  /** From these widths on, a picture counts as regular or wide, and its captions get larger. */
  regularWidth: 480,
  wideWidth: 880,
} as const;
