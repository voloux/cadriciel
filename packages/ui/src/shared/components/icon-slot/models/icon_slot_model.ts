import { BaseModel } from "@voloux/ui/core";
import { IconRegistryController, structuralToBootstrapIconMap } from "@voloux/ui/primitives";

import type { StructuralIconName } from "@voloux/ui/primitives";

import type { IconSlotState } from "../types/icon_slot_state.js";

export class IconSlotModel extends BaseModel<IconSlotState> {
  constructor(icon: unknown) {
    super(IconSlotModel.resolveState(icon));
  }

  static resolveState(icon: unknown): IconSlotState {
    if (typeof icon !== "string") {
      return { kind: "node" };
    }
    if (IconRegistryController.isBootstrapIconName(icon)) {
      return { kind: "bootstrap", name: icon };
    }
    if (IconSlotModel.#isStructuralIconName(icon)) {
      return { kind: "bootstrap", name: structuralToBootstrapIconMap[icon] };
    }
    return { kind: "text", text: icon };
  }

  static #isStructuralIconName(value: string): value is StructuralIconName {
    return Object.hasOwn(structuralToBootstrapIconMap, value);
  }

  syncIcon(icon: unknown): void {
    const next = IconSlotModel.resolveState(icon);
    this.syncStateSilent((prev) => {
      if (prev.kind !== next.kind) {
        return next;
      }
      if (prev.kind === "bootstrap" && next.kind === "bootstrap") {
        return prev.name === next.name ? prev : next;
      }
      if (prev.kind === "text" && next.kind === "text") {
        return prev.text === next.text ? prev : next;
      }
      return prev;
    });
  }
}
