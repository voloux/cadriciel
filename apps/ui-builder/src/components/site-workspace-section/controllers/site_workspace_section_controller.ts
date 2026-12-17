import { BaseController } from "@voloux/ui/core";

import { SiteWorkspaceSectionModel } from "../models/site_workspace_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { SiteWorkspaceSectionState } from "../types/site_workspace_section_state.ts";

export class SiteWorkspaceSectionController extends BaseController<
  SiteWorkspaceSectionState,
  SiteWorkspaceSectionModel
> {
  constructor(model: SiteWorkspaceSectionModel = new SiteWorkspaceSectionModel()) {
    super(model);
  }

  selectNavigationItem(id: string, onJumpToSection: (sectionId: string) => void): void {
    if (id === "operations" || id === "planning" || id === "forms") {
      onJumpToSection(id);
      return;
    }
    this.model.setActiveSection(id);
  }

  selectTab(nextTab: string): void {
    this.model.setActiveSection(nextTab);
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.model.setSidebarCollapsed(collapsed);
  }

  toggleSyncingPreview(onNotify: SiteToastTrigger): void {
    this.model.toggleSyncingPreview();
    onNotify("Buffer View Toggled", "Switched live skeleton placeholder preview.", "info");
  }
}
