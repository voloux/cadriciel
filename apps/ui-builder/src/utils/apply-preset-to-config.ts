import type { VolouxConfig, VolouxPreset } from "@voloux/ui/config";

export function applyPresetToConfig(current: VolouxConfig, nextPreset: VolouxPreset): VolouxConfig {
  const preservedColor: NonNullable<VolouxConfig["color"]> = {
    ...(current.color?.scheme !== undefined ? { scheme: current.color.scheme } : {}),
    ...(current.color?.semantic !== undefined ? { semantic: current.color.semantic } : {}),
    ...(current.color?.preserveBrandSeed !== undefined
      ? { preserveBrandSeed: current.color.preserveBrandSeed }
      : {}),
  };

  const preservedGeometryScale: NonNullable<VolouxConfig["geometryScale"]> =
    current.geometryScale?.density !== undefined ? { density: current.geometryScale.density } : {};

  const preservedLayout: NonNullable<VolouxConfig["layout"]> =
    current.layout?.direction !== undefined ? { direction: current.layout.direction } : {};

  return {
    ...(current.$schema !== undefined ? { $schema: current.$schema } : {}),
    version: "1.0",
    preset: nextPreset,
    palette: { brand: current.palette.brand, neutral: current.palette.neutral },
    typography: {
      fontFamily: { sans: [...current.typography.fontFamily.sans] },
      baseSize: current.typography.baseSize,
    },
    geometry: {
      spacingUnit: current.geometry.spacingUnit,
      radiusBase: current.geometry.radiusBase,
    },
    ...(Object.keys(preservedColor).length > 0 ? { color: preservedColor } : {}),
    ...(Object.keys(preservedGeometryScale).length > 0
      ? { geometryScale: preservedGeometryScale }
      : {}),
    ...(Object.keys(preservedLayout).length > 0 ? { layout: preservedLayout } : {}),
  };
}
