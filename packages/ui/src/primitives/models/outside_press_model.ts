import { BaseModel } from "@voloux/ui/core";

import type { OutsidePressState } from "../types/outside_press_state.js";

export class OutsidePressModel extends BaseModel<OutsidePressState> {
  constructor(enabled = true) {
    super({ enabled });
  }

  setEnabled(enabled: boolean): void {
    this.syncStateSilent((prev) => (prev.enabled === enabled ? prev : { enabled }));
  }
}
