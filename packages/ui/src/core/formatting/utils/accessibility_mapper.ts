import type { AriaAccessibilityInput } from "../types/aria_accessibility_input.js";
import type { NativeAccessibilityProps } from "../types/native_accessibility_props.js";

export class AccessibilityMapper {
  /** Roles read out as one element. A native view has to say so before a screen reader stops at it. */
  static readonly #SINGLE_ELEMENT_ROLES: ReadonlySet<string> = new Set([
    "button",
    "checkbox",
    "img",
    "menuitemcheckbox",
    "menuitemradio",
    "meter",
    "option",
    "progressbar",
    "radio",
    "slider",
    "switch",
    "tab",
  ]);

  static readonly ROLE_MAP: Readonly<
    Record<string, NativeAccessibilityProps["accessibilityRole"]>
  > = {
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
    meter: "progressbar",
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

  static mapAriaToNativeAccessibility(input: AriaAccessibilityInput): NativeAccessibilityProps {
    const mappedRole =
      input.role !== undefined ? AccessibilityMapper.ROLE_MAP[input.role] : undefined;

    const hasValue =
      input["aria-valuemin"] !== undefined ||
      input["aria-valuemax"] !== undefined ||
      input["aria-valuenow"] !== undefined ||
      input["aria-valuetext"] !== undefined;

    return {
      accessible:
        input.role !== undefined && AccessibilityMapper.#SINGLE_ELEMENT_ROLES.has(input.role)
          ? true
          : undefined,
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

  mapAriaToNativeAccessibility(input: AriaAccessibilityInput): NativeAccessibilityProps {
    return AccessibilityMapper.mapAriaToNativeAccessibility(input);
  }
}
