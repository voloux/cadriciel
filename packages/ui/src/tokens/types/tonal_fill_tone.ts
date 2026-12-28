import type { SemanticTone } from "./semantic_tone.js";

/**
 * Tones whose fills follow the surface they are drawn on. The brand is one of them because black,
 * navy, and gray brands tint a selected row as faintly as the neutral ramp does.
 */
export type TonalFillTone = Extract<SemanticTone, "neutral" | "brand">;
