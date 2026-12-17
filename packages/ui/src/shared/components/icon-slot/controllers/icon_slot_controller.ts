import { BaseController } from "@voloux/ui/core";

import { IconSlotModel } from "../models/icon_slot_model.js";

import type { IconSlotState } from "../types/icon_slot_state.js";

export class IconSlotController extends BaseController<IconSlotState, IconSlotModel> {
  constructor(icon: unknown) {
    super(new IconSlotModel(icon));
  }

  syncIcon(icon: unknown): void {
    this.model.syncIcon(icon);
  }
}
