import type { PrimitiveStyle } from "@voloux/ui/primitives";

export function resolveBackdropBlurStyle(options: {
  readonly scrim: string;
  readonly backdropBlur: boolean;
  readonly reducedTransparency: boolean;
  readonly blurPx?: number | undefined;
}): PrimitiveStyle & { readonly WebkitBackdropFilter?: string | undefined } {
  if (!options.backdropBlur || options.reducedTransparency) {
    return { backgroundColor: options.scrim };
  }

  const blurPx = options.blurPx ?? 8;
  const blurValue = `blur(${String(blurPx)}px)`;

  return {
    backgroundColor: options.scrim,
    backdropFilter: blurValue,
    WebkitBackdropFilter: blurValue,
  };
}
