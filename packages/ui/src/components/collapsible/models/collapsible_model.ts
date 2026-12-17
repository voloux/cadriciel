import { BaseModel, DisclosureModel } from "@voloux/ui/core";

import type { CollapsibleModelOptions } from "../types/collapsible_model_options.js";
import type { CollapsibleState } from "../types/collapsible_state.js";

export class CollapsibleModel extends BaseModel<CollapsibleState> {
  static readonly #CONTENT_ID = "content";
  #controlledOpen: boolean | undefined;
  readonly #disclosureModel: DisclosureModel;

  constructor(options: CollapsibleModelOptions = {}) {
    const defaultOpen = options.defaultOpen === true;
    const disclosureModel = new DisclosureModel({
      mode: "single",
      collapsible: true,
      initialOpenIds: defaultOpen ? [CollapsibleModel.#CONTENT_ID] : [],
    });
    const isOpen = options.open ?? disclosureModel.isOpen(CollapsibleModel.#CONTENT_ID);

    super({
      open: isOpen,
      hovered: false,
      pressed: false,
      focused: false,
      disabled: options.disabled === true,
    });

    this.#controlledOpen = options.open;
    this.#disclosureModel = disclosureModel;
  }

  getDisclosureModel(): DisclosureModel {
    return this.#disclosureModel;
  }

  isControlled(): boolean {
    return this.#controlledOpen !== undefined;
  }

  syncOptions(options: CollapsibleModelOptions): void {
    this.#controlledOpen = options.open;
    const disabled = options.disabled === true;
    const open = options.open ?? this.#disclosureModel.isOpen(CollapsibleModel.#CONTENT_ID);

    this.syncStateSilent((prev) => {
      const nextHovered = disabled ? false : prev.hovered;
      const nextPressed = disabled ? false : prev.pressed;
      if (
        prev.open === open &&
        prev.disabled === disabled &&
        prev.hovered === nextHovered &&
        prev.pressed === nextPressed
      ) {
        return prev;
      }
      return { ...prev, open, disabled, hovered: nextHovered, pressed: nextPressed };
    });
  }

  toggle(): boolean | null {
    const current = this.getState();
    if (current.disabled) {
      return null;
    }
    const nextOpen = !current.open;
    if (!this.isControlled()) {
      if (nextOpen) {
        this.#disclosureModel.open(CollapsibleModel.#CONTENT_ID);
      } else {
        this.#disclosureModel.close(CollapsibleModel.#CONTENT_ID);
      }
      this.updateState((prev) => ({
        ...prev,
        open: this.#disclosureModel.isOpen(CollapsibleModel.#CONTENT_ID),
      }));
    }
    return nextOpen;
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => {
      if (prev.disabled && hovered) {
        return prev;
      }
      const nextPressed = hovered ? prev.pressed : false;
      if (prev.hovered === hovered && prev.pressed === nextPressed) {
        return prev;
      }
      return { ...prev, hovered, pressed: nextPressed };
    });
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => {
      if (prev.disabled && pressed) {
        return prev;
      }
      return prev.pressed === pressed ? prev : { ...prev, pressed };
    });
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }
}
