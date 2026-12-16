import { oklchToSrgbHex } from "./oklch-to-srgb-hex.js";
import { parseColorToOklch } from "./parse-color-to-oklch.js";

import type { CompiledTokenSet } from "../types/compiled-token-set.js";
import type { SeedColorAdjustment } from "../types/seed-color-adjustment.js";

const SCHEMES = ["light", "dark"] as const;
const SEMANTIC_TONES = ["secondary", "accent", "success", "warning", "danger", "info"] as const;

/**
 * Lists the configured seed colors that `color.preserveBrandSeed` could not keep exact.
 *
 * `preserveBrandSeed` keeps a seed on the solid step only while a readable foreground exists under
 * the active `color.contrast` mode; otherwise the solid color is shifted until one does. That shift
 * is silent at runtime, so a brand color can render differently from the configured hex (for
 * example `#FF6363` under `apca-strict`). This reports every such shift so it can be resolved in
 * the config, typically by choosing a less strict `color.contrast` mode. Returns an empty list when
 * `preserveBrandSeed` is off, because seeds are then re-shaped by design.
 */
export function findAdjustedSeedColors(tokens: CompiledTokenSet): readonly SeedColorAdjustment[] {
  const { color, palette } = tokens.config;
  if (!color.preserveBrandSeed) {
    return [];
  }

  const adjustments: SeedColorAdjustment[] = [];
  for (const scheme of SCHEMES) {
    const requestedByTone = { brand: color.brand[scheme] ?? palette.brand, ...color.semantic };
    for (const tone of ["brand", ...SEMANTIC_TONES] as const) {
      const requested = requestedByTone[tone];
      if (requested !== undefined) {
        const requestedHex = oklchToSrgbHex({ ...parseColorToOklch(requested), alpha: 1 });
        const resolved = tokens[scheme].ramps[tone].step9;
        if (requestedHex.toLowerCase() !== resolved.toLowerCase()) {
          adjustments.push({
            scheme,
            tone,
            requested: requestedHex,
            resolved,
            contrast: color.contrast,
          });
        }
      }
    }
  }
  return adjustments;
}
