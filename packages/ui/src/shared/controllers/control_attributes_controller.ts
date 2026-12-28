import { BrowserNodeGuard } from "@voloux/ui/core";

/**
 * Connects a control of an app with the panel that belongs to it. A component gets the attributes
 * for that as props, but not every component passes them on to its button.
 */
export class ControlAttributesController {
  static readonly #CONTROL_TAGS: ReadonlySet<unknown> = new Set([
    "a",
    "button",
    "input",
    "select",
    "summary",
    "textarea",
  ]);

  static readonly #CONTROL_SELECTOR = [
    ...ControlAttributesController.#CONTROL_TAGS,
    '[role="button"]',
    '[role="link"]',
    '[contenteditable="true"]',
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");

  readonly #written = new Map<string, string>();
  #completed: Element | null = null;
  #described: Element | null = null;
  #descriptionId: string | undefined;

  /** Whether elements of this type are controls, whatever attributes they have. */
  static isControlTag(type: unknown): boolean {
    return ControlAttributesController.#CONTROL_TAGS.has(type);
  }

  /** The first control inside of an element. Always `null` for the views of React Native. */
  static findControl(container: unknown): Element | null {
    return BrowserNodeGuard.isElement(container)
      ? container.querySelector(ControlAttributesController.#CONTROL_SELECTOR)
      : null;
  }

  /** Whether the control inside of an element is there, but cannot be used. */
  static hasDisabledControl(container: unknown): boolean {
    const control = ControlAttributesController.findControl(container);
    return (
      control !== null &&
      (control.hasAttribute("disabled") || control.getAttribute("aria-disabled") === "true")
    );
  }

  static #readIds(control: Element): readonly string[] {
    return (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  }

  static #writeIds(control: Element, ids: readonly string[]): void {
    if (ids.length === 0) {
      control.removeAttribute("aria-describedby");
    } else {
      control.setAttribute("aria-describedby", ids.join(" "));
    }
  }

  /** Sets the attributes that the control does not have from its component. */
  complete(container: unknown, attributes: Readonly<Record<string, string | undefined>>): void {
    const control = ControlAttributesController.findControl(container);
    if (control !== this.#completed) {
      this.#completed = control;
      this.#written.clear();
    }
    if (control === null) {
      return;
    }
    for (const [name, value] of Object.entries(attributes)) {
      const current = control.getAttribute(name);
      if (current !== null && current !== this.#written.get(name)) {
        continue;
      }
      if (value === undefined) {
        control.removeAttribute(name);
        this.#written.delete(name);
      } else {
        control.setAttribute(name, value);
        this.#written.set(name, value);
      }
    }
  }

  /** Lets an element describe the control, next to others that already do. */
  describe(container: unknown, id: string | undefined): void {
    const control = ControlAttributesController.findControl(container);
    if (control === this.#described && id === this.#descriptionId) {
      return;
    }
    if (this.#described !== null) {
      const rest = ControlAttributesController.#readIds(this.#described);
      ControlAttributesController.#writeIds(
        this.#described,
        rest.filter((other) => other !== this.#descriptionId),
      );
    }
    this.#described = id === undefined ? null : control;
    this.#descriptionId = id;
    if (id !== undefined && control !== null) {
      const ids = ControlAttributesController.#readIds(control);
      ControlAttributesController.#writeIds(control, [...new Set([...ids, id])]);
    }
  }
}
