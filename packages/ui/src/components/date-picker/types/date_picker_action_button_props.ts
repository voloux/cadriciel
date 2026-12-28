import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DatePickerActionButtonProps {
  readonly label: string;
  readonly ariaPressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
}
