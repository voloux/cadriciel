import { BaseModel } from "@voloux/ui/core";

import type { UiBuilderAppState } from "../types/ui_builder_app_state.ts";

export class UiBuilderAppModel extends BaseModel<UiBuilderAppState> {
  constructor() {
    super({ sidebarCollapsed: false, sidebarWidthPx: 380 });
  }

  toggleSidebarCollapsed(): void {
    this.updateState((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }));
  }

  setSidebarWidthPx(sidebarWidthPx: number): void {
    this.updateState((prev) =>
      prev.sidebarWidthPx === sidebarWidthPx ? prev : { ...prev, sidebarWidthPx },
    );
  }
}
