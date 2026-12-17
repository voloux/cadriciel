import { BaseModel } from "@voloux/ui/core";

import type { SiteWorkspaceSectionState } from "../types/site_workspace_section_state.ts";

export class SiteWorkspaceSectionModel extends BaseModel<SiteWorkspaceSectionState> {
  constructor() {
    super({
      railId: "analytics",
      sidebarCollapsed: false,
      activeTab: "analytics",
      syncingPreview: false,
    });
  }

  setActiveSection(sectionId: string): void {
    this.updateState((prev) =>
      prev.railId === sectionId && prev.activeTab === sectionId
        ? prev
        : { ...prev, railId: sectionId, activeTab: sectionId },
    );
  }

  setSidebarCollapsed(sidebarCollapsed: boolean): void {
    this.updateState((prev) =>
      prev.sidebarCollapsed === sidebarCollapsed ? prev : { ...prev, sidebarCollapsed },
    );
  }

  toggleSyncingPreview(): void {
    this.updateState((prev) => ({ ...prev, syncingPreview: !prev.syncingPreview }));
  }
}
