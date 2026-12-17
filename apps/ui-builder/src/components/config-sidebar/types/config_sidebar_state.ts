import type { BuilderControlTab } from "../../../builder-config/index.ts";

export interface ConfigSidebarState {
  readonly activeTab: BuilderControlTab;
  readonly searchQuery: string;
  readonly isDraggingFile: boolean;
}
