import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface MasonryStyleInput {
  readonly gap?: number | string | undefined;
  readonly spacing: Record<string, number>;
  readonly layoutTransitions: boolean;
  readonly reducedMotion: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
