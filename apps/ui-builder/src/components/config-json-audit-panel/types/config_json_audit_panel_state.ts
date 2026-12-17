import type { AuditFilterMode } from "./audit_filter_mode.ts";
import type { ConfigJsonDraftState } from "./config_json_draft_state.ts";
import type { CssExportMode } from "./css_export_mode.ts";

export interface ConfigJsonAuditPanelState {
  readonly jsonExportMode: "clean" | "full";
  readonly cssExportMode: CssExportMode;
  readonly rampScheme: "light" | "dark";
  readonly auditFilter: AuditFilterMode;
  readonly draftState: ConfigJsonDraftState | null;
  readonly copiedJson: boolean;
  readonly copiedCss: boolean;
}
