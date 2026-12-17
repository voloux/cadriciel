import { BaseModel } from "@voloux/ui/core";

import type { TextSlotState } from "../types/text_slot_state.js";

export class TextSlotModel extends BaseModel<TextSlotState> {
  constructor(content: unknown) {
    super(TextSlotModel.resolveState(content));
  }

  static resolveState(content: unknown): TextSlotState {
    if (typeof content === "string" || typeof content === "number") {
      return { kind: "primitive", value: content };
    }
    return { kind: "node" };
  }

  syncContent(content: unknown): void {
    const next = TextSlotModel.resolveState(content);
    this.syncStateSilent((prev) => {
      if (prev.kind !== next.kind) {
        return next;
      }
      if (prev.kind === "primitive" && next.kind === "primitive") {
        return prev.value === next.value ? prev : next;
      }
      return prev;
    });
  }
}
