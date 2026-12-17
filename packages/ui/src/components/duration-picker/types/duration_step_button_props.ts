import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DurationStepButtonProps {
  readonly ariaLabel: string;
  readonly disabled: boolean;
  readonly iconName: "chevron-up" | "chevron-down";
  readonly hoverBackgroundColor: string;
  readonly hoverColor: string;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
  readonly onHoldStart?: (() => void) | undefined;
  readonly onHoldEnd?: (() => void) | undefined;
}
