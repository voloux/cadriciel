import type { PrimitiveStyle } from "@voloux/ui/primitives";

export function resolveBubbleRadii(options: {
  readonly isOwn: boolean;
  readonly isFirstInGroup: boolean;
  readonly isLastInGroup: boolean;
  readonly fullRadius: number;
  readonly tightRadius: number;
}): PrimitiveStyle {
  const { isOwn, isFirstInGroup, isLastInGroup, fullRadius, tightRadius } = options;

  if (isOwn) {
    return {
      borderStartStartRadius: fullRadius,
      borderEndStartRadius: fullRadius,
      borderStartEndRadius: isFirstInGroup ? fullRadius : tightRadius,
      borderEndEndRadius: isLastInGroup ? fullRadius : tightRadius,
    };
  }

  return {
    borderStartEndRadius: fullRadius,
    borderEndEndRadius: fullRadius,
    borderStartStartRadius: isFirstInGroup ? fullRadius : tightRadius,
    borderEndStartRadius: isLastInGroup ? fullRadius : tightRadius,
  };
}
