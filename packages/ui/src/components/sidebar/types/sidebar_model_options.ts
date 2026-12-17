import type { SidebarSection } from "./sidebar_section.js";

export interface SidebarModelOptions {
  readonly sections: readonly SidebarSection[];
  readonly collapsed?: boolean | undefined;
  readonly defaultCollapsed?: boolean | undefined;
}
