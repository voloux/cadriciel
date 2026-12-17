import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DurationPresetButtonProps {
  readonly label: string;
  readonly isSelected: boolean;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
}
