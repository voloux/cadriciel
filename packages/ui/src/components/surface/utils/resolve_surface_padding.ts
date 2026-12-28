import { SpacingValueResolver } from "../../../shared/index.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function resolveSurfacePadding(
  padding: number | string | undefined,
  tokens: CompiledTokenSet,
): number | undefined {
  return SpacingValueResolver.resolvePixels(padding, tokens.spacing);
}
