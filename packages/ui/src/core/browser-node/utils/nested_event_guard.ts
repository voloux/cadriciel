import { BrowserNodeGuard } from "./browser_node_guard.js";

/**
 * Tells whether an event was meant for something inside of the element that hears it: for a control
 * there, such as a link in a label, or for a panel that a control has opened. React passes on the
 * events of a panel even if it is drawn at the end of the page.
 */
export class NestedEventGuard {
  /**
   * Attributes for an area that belongs to a control beside or behind it, such as the track of a
   * slider or the content of a pressable card. A press there is one of the control.
   */
  static readonly PRESS_AREA = { "data-vx-press-area": "true" } as const;

  static readonly #CONTROLS = [
    "a[href]",
    "audio[controls]",
    "button",
    'input:not([type="hidden"])',
    "label",
    "select",
    "summary",
    "textarea",
    "video[controls]",
    '[contenteditable]:not([contenteditable="false"])',
    '[tabindex]:not([tabindex="-1"])',
    ...[
      "button",
      "checkbox",
      "combobox",
      "link",
      "listbox",
      "menuitem",
      "menuitemcheckbox",
      "menuitemradio",
      "option",
      "radio",
      "searchbox",
      "slider",
      "spinbutton",
      "switch",
      "tab",
      "textbox",
      "treeitem",
    ].map((role) => `[role="${role}"]`),
  ].join(", ");

  /** Whether an event comes from a panel that is open inside of the element, such as a menu. */
  static isFromPanel(event: object): boolean {
    const target: unknown = Reflect.get(event, "target");
    const handler: unknown = Reflect.get(event, "currentTarget");
    if (!BrowserNodeGuard.isElement(target) || !BrowserNodeGuard.isElement(handler)) {
      return false;
    }
    if (!handler.contains(target)) {
      return true;
    }
    // Other panels stand next to their control and are only lifted above the page.
    const layer = target.closest("[data-vx-anchor-layer]");
    return layer !== null && layer !== handler && handler.contains(layer);
  }

  /** Whether an event comes from a control inside of the element, or from a panel that is open. */
  static isFromControl(event: object): boolean {
    return (
      NestedEventGuard.isFromFocusableControl(event) ||
      NestedEventGuard.#isFromInside(event, "[data-vx-press-area]")
    );
  }

  /** The same without the areas beside a control, whose press does not move the focus by itself. */
  static isFromFocusableControl(event: object): boolean {
    return (
      NestedEventGuard.isFromPanel(event) ||
      NestedEventGuard.#isFromInside(event, NestedEventGuard.#CONTROLS)
    );
  }

  static #isFromInside(event: object, selector: string): boolean {
    const target: unknown = Reflect.get(event, "target");
    const handler: unknown = Reflect.get(event, "currentTarget");
    if (!BrowserNodeGuard.isElement(target) || !BrowserNodeGuard.isElement(handler)) {
      return false;
    }
    const source = target.closest(selector);
    return source !== null && source !== handler && handler.contains(source);
  }
}
