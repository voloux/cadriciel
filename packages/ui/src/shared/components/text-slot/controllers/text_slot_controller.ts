import { BaseController } from "@voloux/ui/core";

import { TextSlotModel } from "../models/text_slot_model.js";

import type { TextSlotState } from "../types/text_slot_state.js";

export class TextSlotController extends BaseController<TextSlotState, TextSlotModel> {
  constructor(content: unknown) {
    super(new TextSlotModel(content));
  }

  syncContent(content: unknown): void {
    this.model.syncContent(content);
  }
}
