import type { ResolvedVolouxConfig } from "./resolved_voloux_config.js";

export interface PresetDefinition {
  readonly color: Pick<ResolvedVolouxConfig["color"], "contrast" | "darkModel" | "chromaScale">;
  readonly surface: ResolvedVolouxConfig["surface"];
  readonly motionProfile: ResolvedVolouxConfig["motion"]["profile"];
  readonly interaction: {
    readonly press: Pick<
      ResolvedVolouxConfig["interaction"]["press"],
      "scale" | "opacity" | "effect"
    >;
    readonly hover: ResolvedVolouxConfig["interaction"]["hover"];
    readonly focusRing: ResolvedVolouxConfig["interaction"]["focusRing"];
  };
  readonly defaults: {
    readonly button: Pick<ResolvedVolouxConfig["defaults"]["button"], "emphasis">;
    readonly input: Pick<ResolvedVolouxConfig["defaults"]["input"], "emphasis">;
    readonly sheet: ResolvedVolouxConfig["defaults"]["sheet"];
  };
  readonly radiusMultiplier: number;
  readonly borderRadiusCap?: number | undefined;
  readonly icons?:
    | { readonly strokeWidth: number; readonly lineCap: "round" | "square" }
    | undefined;
  readonly canvasLightness?:
    | {
        readonly light: number;
        readonly dark: number;
        readonly warmChroma?: number | undefined;
        readonly warmHue?: number | undefined;
      }
    | undefined;
  readonly neutralTint?: { readonly chroma: number; readonly hue: number } | undefined;
  readonly typography?:
    | {
        readonly bodyRole?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly headingRole?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly uiRole?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly quoteRole?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly scaleRatio?: number | undefined;
        readonly weights?:
          | {
              readonly regular?: number | undefined;
              readonly medium?: number | undefined;
              readonly semibold?: number | undefined;
              readonly bold?: number | undefined;
            }
          | undefined;
        readonly lineHeightScale?: number | undefined;
        readonly letterSpacingOffset?: number | undefined;
        readonly defaultFontStacks?:
          | {
              readonly sans?: readonly string[] | undefined;
              readonly display?: readonly string[] | undefined;
              readonly serif?: readonly string[] | undefined;
              readonly mono?: readonly string[] | undefined;
            }
          | undefined;
      }
    | undefined;
}
