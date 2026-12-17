import type { ColorAxisConfig } from "./color_axis_config.js";
import type { ComponentDefaultsConfig } from "./component_defaults_config.js";
import type { GeometryConfig } from "./geometry_config.js";
import type { GeometryScaleConfig } from "./geometry_scale_config.js";
import type { IconsAxisConfig } from "./icons_axis_config.js";
import type { InteractionAxisConfig } from "./interaction_axis_config.js";
import type { LayoutAxisConfig } from "./layout_axis_config.js";
import type { MotionAxisConfig } from "./motion_axis_config.js";
import type { PaletteConfig } from "./palette_config.js";
import type { SurfaceAxisConfig } from "./surface_axis_config.js";
import type { TypographyConfig } from "./typography_config.js";
import type { TypographyScaleConfig } from "./typography_scale_config.js";
import type { VolouxPreset } from "./voloux_preset.js";

export interface VolouxConfig {
  readonly $schema?: string | undefined;
  readonly version: "1.0";
  readonly preset: VolouxPreset;
  readonly palette: PaletteConfig;
  readonly typography: TypographyConfig;
  readonly geometry: GeometryConfig;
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
