import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DateRangeActionButtonProps {
  readonly label: string;
  readonly ariaLabel?: string | undefined;
  readonly ariaPressed?: boolean | undefined;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onBlur?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onHoverIn?: (() => void) | undefined;
  readonly onHoverOut?: (() => void) | undefined;
  readonly onPress: () => void;
}
