import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function resolveSurfacePadding(
  padding: number | string | undefined,
  tokens: CompiledTokenSet,
): number | undefined {
  if (padding === undefined) {
    return undefined;
  }
  if (typeof padding === "number") {
    return padding;
  }
  return tokens.spacing[padding];
}
