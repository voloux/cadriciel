import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { NativeSelectOption } from "./native_select_option.js";

export interface NativeSelectPrimitiveProps {
  readonly hiddenOnly?: boolean | undefined;
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly value?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly options?: readonly NativeSelectOption[] | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChangeValue?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
}
