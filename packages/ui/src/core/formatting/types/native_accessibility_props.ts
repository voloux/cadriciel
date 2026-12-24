export interface NativeAccessibilityProps {
  /** Set for roles that are read out as one element, such as a button, a slider, or an image. */
  readonly accessible?: true | undefined;
  readonly accessibilityRole?:
    | "none"
    | "button"
    | "link"
    | "search"
    | "image"
    | "keyboardkey"
    | "text"
    | "adjustable"
    | "imagebutton"
    | "header"
    | "summary"
    | "alert"
    | "checkbox"
    | "combobox"
    | "menu"
    | "menubar"
    | "menuitem"
    | "progressbar"
    | "radio"
    | "radiogroup"
    | "scrollbar"
    | "spinbutton"
    | "switch"
    | "tab"
    | "tablist"
    | "timer"
    | "list"
    | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly accessibilityState: {
    readonly disabled?: boolean | undefined;
    readonly selected?: boolean | undefined;
    readonly checked?: boolean | "mixed" | undefined;
    readonly busy?: boolean | undefined;
    readonly expanded?: boolean | undefined;
  };
  readonly accessibilityValue?:
    | {
        readonly min?: number | undefined;
        readonly max?: number | undefined;
        readonly now?: number | undefined;
        readonly text?: string | undefined;
      }
    | undefined;
}
