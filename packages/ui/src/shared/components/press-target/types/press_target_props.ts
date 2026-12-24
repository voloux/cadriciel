export interface PressTargetProps {
  readonly ariaLabel?: string | undefined;
  /** Ids of the elements that name the target, such as the title of the card it covers. */
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaPressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly onPress: () => void;
  readonly onPressIn?: (() => void) | undefined;
  readonly onPressOut?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
}
