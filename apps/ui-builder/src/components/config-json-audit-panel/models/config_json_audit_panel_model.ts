import { BaseModel } from "@voloux/ui/core";

import type { AuditFilterMode } from "../types/audit_filter_mode.ts";
import type { ConfigJsonAuditPanelState } from "../types/config_json_audit_panel_state.ts";
import type { ConfigJsonDraftState } from "../types/config_json_draft_state.ts";
import type { CssExportMode } from "../types/css_export_mode.ts";

export class ConfigJsonAuditPanelModel extends BaseModel<ConfigJsonAuditPanelState> {
  constructor(initialRampScheme: "light" | "dark") {
    super({
      jsonExportMode: "clean",
      cssExportMode: "web",
      rampScheme: initialRampScheme,
      auditFilter: "all",
      draftState: null,
      copiedJson: false,
      copiedCss: false,
    });
  }

  setJsonExportMode(jsonExportMode: "clean" | "full"): void {
    this.updateState((prev) => ({ ...prev, jsonExportMode, draftState: null }));
  }

  setCssExportMode(cssExportMode: CssExportMode): void {
    this.updateState((prev) =>
      prev.cssExportMode === cssExportMode ? prev : { ...prev, cssExportMode },
    );
  }

  setRampScheme(rampScheme: "light" | "dark"): void {
    this.updateState((prev) => (prev.rampScheme === rampScheme ? prev : { ...prev, rampScheme }));
  }

  setAuditFilter(auditFilter: AuditFilterMode): void {
    this.updateState((prev) =>
      prev.auditFilter === auditFilter ? prev : { ...prev, auditFilter },
    );
  }

  setDraftState(draftState: ConfigJsonDraftState | null): void {
    this.updateState((prev) => (prev.draftState === draftState ? prev : { ...prev, draftState }));
  }

  setCopiedJson(copiedJson: boolean): void {
    this.updateState((prev) => (prev.copiedJson === copiedJson ? prev : { ...prev, copiedJson }));
  }

  setCopiedCss(copiedCss: boolean): void {
    this.updateState((prev) => (prev.copiedCss === copiedCss ? prev : { ...prev, copiedCss }));
  }
}
