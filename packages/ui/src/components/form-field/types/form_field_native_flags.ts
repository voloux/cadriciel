/** The reasons a native control can give for refusing its value, as in the DOM's `ValidityState`. */
export interface FormFieldNativeFlags {
  readonly valueMissing: boolean;
  readonly typeMismatch: boolean;
  readonly patternMismatch: boolean;
  readonly tooLong: boolean;
  readonly tooShort: boolean;
  readonly rangeUnderflow: boolean;
  readonly rangeOverflow: boolean;
  readonly stepMismatch: boolean;
  readonly customError: boolean;
}
