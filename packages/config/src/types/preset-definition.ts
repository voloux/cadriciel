import type { ResolvedVolouxConfig } from "./resolved-voloux-config.js";

export interface PresetDefinition {
  readonly color: Pick<ResolvedVolouxConfig["color"], "contrast" | "darkModel" | "chromaScale">;
  readonly surface: ResolvedVolouxConfig["surface"];
  readonly motionProfile: ResolvedVolouxConfig["motion"]["profile"];
  readonly interaction: Pick<ResolvedVolouxConfig["interaction"], "press" | "hover" | "focusRing">;
  readonly defaults: Pick<ResolvedVolouxConfig["defaults"], "button" | "input" | "sheet">;
  readonly radiusMultiplier: number;
}
