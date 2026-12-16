import type { PartialVolouxConfig } from "../types/partial-voloux-config.js";
import type { VolouxConfig } from "../types/voloux-config.js";

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge<T extends object>(
  base: T | undefined,
  override: T | undefined,
): Partial<T> | undefined {
  if (base === undefined && override === undefined) {
    return undefined;
  }
  const result: Partial<T> = {};
  if (base !== undefined) {
    const baseEntries: ReadonlyArray<readonly [string, unknown]> = Object.entries(base);
    for (const [key, value] of baseEntries) {
      if (value !== undefined) {
        Object.assign(result, { [key]: value });
      }
    }
  }
  if (override !== undefined) {
    const record: Readonly<Record<string, unknown>> = result;
    const overrideEntries: ReadonlyArray<readonly [string, unknown]> = Object.entries(override);
    for (const [key, value] of overrideEntries) {
      if (value === undefined) {
        continue;
      }
      const existing = record[key];
      if (isPlainObject(existing) && isPlainObject(value)) {
        Object.assign(result, { [key]: deepMerge(existing, value) });
      } else {
        Object.assign(result, { [key]: value });
      }
    }
  }
  return result;
}

/**
 * Merges a partial override into a base configuration without resolving it. Plain objects merge key
 * by key, primitives and arrays replace the inherited value, and `undefined` fields are ignored.
 * The result is still an explicit (unresolved) `VolouxConfig`, so preset defaults keep applying to
 * every key neither layer set — which is what lets nested providers inherit exact source values
 * instead of reverse-engineering them from a resolved config.
 */
export function mergeConfig(base: VolouxConfig, override: PartialVolouxConfig): VolouxConfig {
  return {
    ...(base.$schema === undefined ? {} : { $schema: base.$schema }),
    version: "1.0",
    preset: override.preset ?? base.preset,
    palette: {
      brand: override.palette?.brand ?? base.palette.brand,
      neutral: override.palette?.neutral ?? base.palette.neutral,
    },
    typography: {
      fontFamily: {
        sans: override.typography?.fontFamily?.sans ?? base.typography.fontFamily.sans,
      },
      baseSize: override.typography?.baseSize ?? base.typography.baseSize,
    },
    geometry: {
      spacingUnit: override.geometry?.spacingUnit ?? base.geometry.spacingUnit,
      radiusBase: override.geometry?.radiusBase ?? base.geometry.radiusBase,
    },
    color: deepMerge(base.color, override.color),
    surface: deepMerge(base.surface, override.surface),
    typographyScale: deepMerge(base.typographyScale, override.typographyScale),
    geometryScale: deepMerge(base.geometryScale, override.geometryScale),
    motion: deepMerge(base.motion, override.motion),
    interaction: deepMerge(base.interaction, override.interaction),
    layout: deepMerge(base.layout, override.layout),
    icons: deepMerge(base.icons, override.icons),
    defaults: deepMerge(base.defaults, override.defaults),
  };
}
