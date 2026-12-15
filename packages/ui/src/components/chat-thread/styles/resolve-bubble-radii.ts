import type { PrimitiveStyle } from "@voloux/primitives";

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
      borderTopLeftRadius: fullRadius,
      borderBottomLeftRadius: fullRadius,
      borderTopRightRadius: isFirstInGroup ? fullRadius : tightRadius,
      borderBottomRightRadius: isLastInGroup ? fullRadius : tightRadius,
    };
  }

  return {
    borderTopRightRadius: fullRadius,
    borderBottomRightRadius: fullRadius,
    borderTopLeftRadius: isFirstInGroup ? fullRadius : tightRadius,
    borderBottomLeftRadius: isLastInGroup ? fullRadius : tightRadius,
  };
}
