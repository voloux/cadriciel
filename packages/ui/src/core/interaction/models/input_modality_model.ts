import { BaseModel } from "../../mvc/models/base_model.js";

import type { InputModality } from "../types/input_modality.js";

export class InputModalityModel extends BaseModel<InputModality> {
  static readonly #NON_TEXT_INPUT_TYPES: ReadonlySet<string> = new Set([
    "button",
    "checkbox",
    "color",
    "file",
    "hidden",
    "image",
    "radio",
    "range",
    "reset",
    "submit",
  ]);

  static readonly #NAVIGATION_KEYS: ReadonlySet<string> = new Set([
    "Tab",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "Enter",
    " ",
    "Escape",
  ]);

  constructor(initial: InputModality = "keyboard") {
    super(initial);
  }

  static isTextInputLike(target: unknown): boolean {
    if (typeof target !== "object" || target === null) {
      return false;
    }
    const rawTag: unknown = Reflect.get(target, "tagName");
    if (typeof rawTag !== "string") {
      return false;
    }
    const tag = rawTag.toUpperCase();
    if (tag === "TEXTAREA") {
      return true;
    }
    if (tag === "INPUT") {
      const rawType: unknown = Reflect.get(target, "type");
      const type = typeof rawType === "string" ? rawType.toLowerCase() : "text";
      return !InputModalityModel.#NON_TEXT_INPUT_TYPES.has(type);
    }
    const isEditable: unknown = Reflect.get(target, "isContentEditable");
    if (isEditable === true) {
      return true;
    }
    const getAttr: unknown = Reflect.get(target, "getAttribute");
    if (typeof getAttr === "function") {
      const contentEditable: unknown = Reflect.apply(getAttr, target, ["contenteditable"]);
      if (contentEditable === "" || contentEditable === "true") {
        return true;
      }
    }
    return false;
  }

  static isKeyboardModalityEvent(event: {
    readonly key?: string | undefined;
    readonly metaKey?: boolean | undefined;
    readonly altKey?: boolean | undefined;
    readonly ctrlKey?: boolean | undefined;
  }): boolean {
    if (event.metaKey === true || event.altKey === true || event.ctrlKey === true) {
      return false;
    }
    if (event.key === undefined) {
      return true;
    }
    if (InputModalityModel.#NAVIGATION_KEYS.has(event.key)) {
      return true;
    }
    return event.key.length === 1;
  }

  static shouldShowFocusVisible(modality: InputModality, target?: unknown): boolean {
    if (modality === "keyboard") {
      return true;
    }
    return InputModalityModel.isTextInputLike(target);
  }

  setModality(next: InputModality): void {
    this.setState(next);
  }
}
