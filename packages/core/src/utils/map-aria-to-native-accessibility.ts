import type { AriaAccessibilityInput } from "../types/aria-accessibility-input.js";
import type { NativeAccessibilityProps } from "../types/native-accessibility-props.js";

const ROLE_MAP: Readonly<Record<string, NativeAccessibilityProps["accessibilityRole"]>> = {
  alert: "alert",
  button: "button",
  checkbox: "checkbox",
  combobox: "combobox",
  heading: "header",
  img: "image",
  link: "link",
  list: "list",
  menu: "menu",
  menubar: "menubar",
  menuitem: "menuitem",
  none: "none",
  presentation: "none",
  progressbar: "progressbar",
  radio: "radio",
  radiogroup: "radiogroup",
  scrollbar: "scrollbar",
  searchbox: "search",
  slider: "adjustable",
  spinbutton: "spinbutton",
  switch: "switch",
  tab: "tab",
  tablist: "tablist",
  timer: "timer",
};

export function mapAriaToNativeAccessibility(
  input: AriaAccessibilityInput,
): NativeAccessibilityProps {
  const mappedRole = input.role !== undefined ? ROLE_MAP[input.role] : undefined;

  const hasValue =
    input["aria-valuemin"] !== undefined ||
    input["aria-valuemax"] !== undefined ||
    input["aria-valuenow"] !== undefined ||
    input["aria-valuetext"] !== undefined;

  return {
    accessibilityRole: mappedRole,
    accessibilityLabel: input["aria-label"],
    accessibilityState: {
      disabled: input["aria-disabled"],
      selected: input["aria-selected"],
      checked: input["aria-checked"],
      busy: input["aria-busy"],
      expanded: input["aria-expanded"],
    },
    accessibilityValue: hasValue
      ? {
          min: input["aria-valuemin"],
          max: input["aria-valuemax"],
          now: input["aria-valuenow"],
          text: input["aria-valuetext"],
        }
      : undefined,
  };
}
