import { BaseController } from "@voloux/ui/core";

import { UiBuilderAppModel } from "../models/ui_builder_app_model.ts";

import type { UiBuilderAppState } from "../types/ui_builder_app_state.ts";

export class UiBuilderAppController extends BaseController<UiBuilderAppState, UiBuilderAppModel> {
  constructor(model: UiBuilderAppModel = new UiBuilderAppModel()) {
    super(model);
  }

  toggleSidebarCollapse(): void {
    this.model.toggleSidebarCollapsed();
  }

  resizeSidebarWidth(nextWidth: number): void {
    const clamped = Math.max(300, Math.min(540, nextWidth));
    this.model.setSidebarWidthPx(clamped);
  }
}
