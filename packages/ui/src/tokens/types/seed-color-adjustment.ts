import type { SemanticTone } from "./semantic-tone.js";

/** A configured seed color that `color.preserveBrandSeed` could not keep exact. */
export interface SeedColorAdjustment {
  readonly scheme: "light" | "dark";
  readonly tone: Exclude<SemanticTone, "neutral">;
  /** The configured color, normalized to hex. */
  readonly requested: string;
  /** The solid color (`ramps[tone].step9`) the tokens actually use. */
  readonly resolved: string;
  /** The contrast mode whose thresholds the configured color failed. */
  readonly contrast: "standard" | "high" | "apca-strict";
}
