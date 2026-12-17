import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DatePickerSegmentedInputProps {
  readonly value: string | null;
  readonly locale: string;
  readonly isRtl: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly textColor: string;
  readonly mutedColor: string;
  readonly activeBg: string;
  readonly activeColor: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly borderRadius: number;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onCommitDate: (isoDate: string | null) => void;
  readonly onFocusChange?: ((focused: boolean) => void) | undefined;
  readonly onOpenRequest?: (() => void) | undefined;
  readonly onCloseRequest?: (() => void) | undefined;
}
