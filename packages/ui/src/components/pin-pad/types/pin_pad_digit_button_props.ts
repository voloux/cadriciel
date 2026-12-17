import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

export interface PinPadDigitButtonProps {
  readonly digit: string;
  readonly keyId: string;
  readonly keySize: number;
  readonly isDisabled: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly surfaceState: SurfaceInteractionState;
  readonly focusRingShadow: string | undefined;
  readonly radiusFull: number;
  readonly fontSize: number;
  readonly fontWeight: PrimitiveStyle["fontWeight"];
  readonly textColor: string;
  readonly rippleColor: string;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly durationScale: number;
  readonly reducedMotionMode: "system" | "fade" | "instant";
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onDigitPress: (digit: string) => void;
  readonly onHoverChange: (keyId: string | null) => void;
  readonly onPressChange: (keyId: string | null) => void;
  readonly onFocusChange: (keyId: string | null) => void;
}
