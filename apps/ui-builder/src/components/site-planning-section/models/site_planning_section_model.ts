import { BaseModel } from "@voloux/ui/core";

import type { SitePlanningSectionState } from "../types/site_planning_section_state.ts";

export class SitePlanningSectionModel extends BaseModel<SitePlanningSectionState> {
  constructor() {
    super({ activeStep: 1 });
  }

  previousStep(): void {
    this.updateState((prev) => ({ ...prev, activeStep: Math.max(0, prev.activeStep - 1) }));
  }

  advanceStep(): number {
    const next = (this.getState().activeStep + 1) % 4;
    this.updateState((prev) => ({ ...prev, activeStep: next }));
    return next;
  }
}
