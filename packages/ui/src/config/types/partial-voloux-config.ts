import type { ColorAxisConfig } from "./color-axis-config.js";
import type { ComponentDefaultsConfig } from "./component-defaults-config.js";
import type { GeometryConfig } from "./geometry-config.js";
import type { GeometryScaleConfig } from "./geometry-scale-config.js";
import type { IconsAxisConfig } from "./icons-axis-config.js";
import type { InteractionAxisConfig } from "./interaction-axis-config.js";
import type { LayoutAxisConfig } from "./layout-axis-config.js";
import type { MotionAxisConfig } from "./motion-axis-config.js";
import type { PaletteConfig } from "./palette-config.js";
import type { SurfaceAxisConfig } from "./surface-axis-config.js";
import type { TypographyConfig } from "./typography-config.js";
import type { TypographyScaleConfig } from "./typography-scale-config.js";
import type { VolouxPreset } from "./voloux-preset.js";

export interface PartialVolouxConfig {
  readonly preset?: VolouxPreset | undefined;
  readonly palette?: Partial<PaletteConfig> | undefined;
  readonly typography?: Partial<TypographyConfig> | undefined;
  readonly geometry?: Partial<GeometryConfig> | undefined;
  readonly color?: ColorAxisConfig | undefined;
  readonly surface?: SurfaceAxisConfig | undefined;
  readonly typographyScale?: TypographyScaleConfig | undefined;
  readonly geometryScale?: GeometryScaleConfig | undefined;
  readonly motion?: MotionAxisConfig | undefined;
  readonly interaction?: InteractionAxisConfig | undefined;
  readonly layout?: LayoutAxisConfig | undefined;
  readonly icons?: IconsAxisConfig | undefined;
  readonly defaults?: ComponentDefaultsConfig | undefined;
}
