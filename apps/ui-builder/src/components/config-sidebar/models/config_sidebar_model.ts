import { BaseModel } from "@voloux/ui/core";

import type { BuilderControlTab } from "../../../builder-config/index.ts";
import type { ConfigSidebarState } from "../types/config_sidebar_state.ts";

export class ConfigSidebarModel extends BaseModel<ConfigSidebarState> {
  constructor() {
    super({ activeTab: "presets-color", searchQuery: "", isDraggingFile: false });
  }

  setActiveTab(activeTab: BuilderControlTab): void {
    this.updateState((prev) => (prev.activeTab === activeTab ? prev : { ...prev, activeTab }));
  }

  setSearchQuery(searchQuery: string): void {
    this.updateState((prev) =>
      prev.searchQuery === searchQuery ? prev : { ...prev, searchQuery },
    );
  }

  selectTabAndClearSearch(activeTab: BuilderControlTab): void {
    this.updateState((prev) => ({ ...prev, activeTab, searchQuery: "" }));
  }

  setIsDraggingFile(isDraggingFile: boolean): void {
    this.updateState((prev) =>
      prev.isDraggingFile === isDraggingFile ? prev : { ...prev, isDraggingFile },
    );
  }
}
