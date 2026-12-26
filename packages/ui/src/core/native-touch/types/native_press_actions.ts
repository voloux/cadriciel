/** What a button on React Native does when it is pressed. */
export interface NativePressActions {
  /** A button without it, such as a disabled one, leaves the press to the button around it. */
  readonly onPress?: (() => void) | undefined;
  readonly onPressIn?: (() => void) | undefined;
  readonly onPressOut?: (() => void) | undefined;
}
