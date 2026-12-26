/**
 * The codes that carry a logo, by the length of their content. What the free square in the middle
 * hides takes at most three quarters of what such a code can repair, so that some dirt or glare
 * does no harm either.
 */
export const qrLogoLimits = [
  { maxPayloadBytes: 24, errorCorrection: "H", version: 3, maxClearedModules: 9 },
  { maxPayloadBytes: 34, errorCorrection: "H", version: 4, maxClearedModules: 11 },
  { maxPayloadBytes: 44, errorCorrection: "H", version: 5, maxClearedModules: 11 },
  { maxPayloadBytes: 58, errorCorrection: "H", version: 6, maxClearedModules: 13 },
  { maxPayloadBytes: 74, errorCorrection: "Q", version: 6, maxClearedModules: 13 },
  { maxPayloadBytes: 106, errorCorrection: "M", version: 6, maxClearedModules: 11 },
] as const;
