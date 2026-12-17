import type { AuditFilter } from "./audit_filter.js";
import type { DockCorner } from "./dock_corner.js";
import type { StudioTab } from "./studio_tab.js";

export interface VolouxConfigStudioState {
  readonly open: boolean;
  readonly dockCorner: DockCorner;
  readonly activeTab: StudioTab;
  readonly activeProfileId: string | undefined;
  readonly auditFilter: AuditFilter;
  readonly jsonDraft: string;
  readonly jsonDirty: boolean;
  readonly jsonError: string | undefined;
  readonly copiedJson: boolean;
  readonly copiedCss: boolean;
}
