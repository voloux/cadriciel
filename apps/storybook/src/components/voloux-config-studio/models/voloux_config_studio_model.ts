import { ConfigController } from "@voloux/ui/config";
import { BaseModel } from "@voloux/ui/core";
import { ContrastAuditController, TokenCompilerController, WebCssView } from "@voloux/ui/tokens";

import type { VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry, SchemeTokenSet } from "@voloux/ui/tokens";

import type { AuditFilter } from "../types/audit_filter.js";
import type { StringControlKey } from "../types/string_control_key.js";
import type { StudioTab } from "../types/studio_tab.js";
import type { VolouxConfigStudioState } from "../types/voloux_config_studio_state.js";

export class VolouxConfigStudioModel extends BaseModel<VolouxConfigStudioState> {
  constructor(
    initialState: VolouxConfigStudioState = {
      open: false,
      dockCorner: "right",
      activeTab: "core",
      activeProfileId: undefined,
      auditFilter: "all",
      jsonDraft: "",
      jsonDirty: false,
      jsonError: undefined,
      copiedJson: false,
      copiedCss: false,
    },
  ) {
    super(initialState);
  }

  static compileTokens(config: VolouxConfig): CompiledTokenSet {
    return TokenCompilerController.compile(ConfigController.resolve(config));
  }

  static emitCss(tokens: CompiledTokenSet): string {
    return WebCssView.render(tokens);
  }

  static auditContrast(tokens: CompiledTokenSet): readonly ContrastAuditEntry[] {
    return ContrastAuditController.audit(tokens);
  }

  static filterAuditEntries(
    entries: readonly ContrastAuditEntry[],
    filter: AuditFilter,
    resolvedScheme: "light" | "dark",
  ): readonly ContrastAuditEntry[] {
    if (filter === "active") {
      return entries.filter((entry) => entry.scheme === resolvedScheme);
    }
    if (filter === "failed") {
      return entries.filter((entry) => !entry.passed);
    }
    return entries;
  }

  static getDerivedColorHex(
    key: StringControlKey,
    compiledTokens: CompiledTokenSet,
    activeSchemeTokens: SchemeTokenSet,
  ): string {
    switch (key) {
      case "secondaryColor": {
        return activeSchemeTokens.ramps.secondary.step9;
      }
      case "accentColor": {
        return activeSchemeTokens.ramps.accent.step9;
      }
      case "successColor": {
        return activeSchemeTokens.ramps.success.step9;
      }
      case "warningColor": {
        return activeSchemeTokens.ramps.warning.step9;
      }
      case "dangerColor": {
        return activeSchemeTokens.ramps.danger.step9;
      }
      case "infoColor": {
        return activeSchemeTokens.ramps.info.step9;
      }
      case "canvasLight": {
        return compiledTokens.light.canvas;
      }
      case "canvasDark": {
        return compiledTokens.dark.canvas;
      }
      case "foregroundMutedLight": {
        return compiledTokens.light.foregroundMuted;
      }
      case "foregroundMutedDark": {
        return compiledTokens.dark.foregroundMuted;
      }
      default: {
        return activeSchemeTokens.ramps.neutral.step9;
      }
    }
  }

  setOpen(open: boolean): void {
    this.updateState((prev) => (prev.open === open ? prev : { ...prev, open }));
  }

  toggleDockCorner(): void {
    this.updateState((prev) => ({
      ...prev,
      dockCorner: prev.dockCorner === "right" ? "left" : "right",
    }));
  }

  setActiveTab(activeTab: StudioTab): void {
    this.updateState((prev) => (prev.activeTab === activeTab ? prev : { ...prev, activeTab }));
  }

  setActiveProfileId(activeProfileId: string | undefined): void {
    this.updateState((prev) => ({
      ...prev,
      activeProfileId,
      jsonDirty: false,
      jsonError: undefined,
    }));
  }

  setAuditFilter(auditFilter: AuditFilter): void {
    this.updateState((prev) =>
      prev.auditFilter === auditFilter ? prev : { ...prev, auditFilter },
    );
  }

  setJsonDraft(jsonDraft: string): void {
    this.updateState((prev) => ({ ...prev, jsonDraft, jsonDirty: true }));
  }

  setJsonError(jsonError: string | undefined): void {
    this.updateState((prev) => (prev.jsonError === jsonError ? prev : { ...prev, jsonError }));
  }

  clearJsonEditState(): void {
    this.updateState((prev) => ({
      ...prev,
      activeProfileId: undefined,
      jsonDirty: false,
      jsonError: undefined,
    }));
  }

  setCopiedJson(copiedJson: boolean): void {
    this.updateState((prev) => (prev.copiedJson === copiedJson ? prev : { ...prev, copiedJson }));
  }

  setCopiedCss(copiedCss: boolean): void {
    this.updateState((prev) => (prev.copiedCss === copiedCss ? prev : { ...prev, copiedCss }));
  }
}
