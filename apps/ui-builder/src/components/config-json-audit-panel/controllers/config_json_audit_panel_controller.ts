import { BaseController } from "@voloux/ui/core";
import { TailwindThemeCssView, WebCssView } from "@voloux/ui/tokens";

import { ConfigJsonAuditPanelModel } from "../models/config_json_audit_panel_model.ts";

import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { AuditFilterMode } from "../types/audit_filter_mode.ts";
import type { ConfigJsonAuditPanelState } from "../types/config_json_audit_panel_state.ts";
import type { CssExportMode } from "../types/css_export_mode.ts";

export class ConfigJsonAuditPanelController extends BaseController<
  ConfigJsonAuditPanelState,
  ConfigJsonAuditPanelModel
> {
  #jsonCopyTimer: ReturnType<typeof globalThis.setTimeout> | undefined;
  #cssCopyTimer: ReturnType<typeof globalThis.setTimeout> | undefined;

  constructor(initialRampScheme: "light" | "dark" = "light") {
    super(new ConfigJsonAuditPanelModel(initialRampScheme));
  }

  static compileCss(tokens: CompiledTokenSet, mode: CssExportMode): string {
    return mode === "tailwind" ? TailwindThemeCssView.render(tokens) : WebCssView.render(tokens);
  }

  static filterAuditEntries(
    entries: readonly ContrastAuditEntry[],
    filter: AuditFilterMode,
  ): readonly ContrastAuditEntry[] {
    if (filter === "failed") {
      return entries.filter((entry) => !entry.passed);
    }
    if (filter === "light" || filter === "dark") {
      return entries.filter((entry) => entry.scheme === filter);
    }
    return entries;
  }

  protected override onUnmount(): void {
    if (this.#jsonCopyTimer !== undefined) {
      globalThis.clearTimeout(this.#jsonCopyTimer);
      this.#jsonCopyTimer = undefined;
    }
    if (this.#cssCopyTimer !== undefined) {
      globalThis.clearTimeout(this.#cssCopyTimer);
      this.#cssCopyTimer = undefined;
    }
  }

  setJsonExportMode(mode: "clean" | "full"): void {
    this.model.setJsonExportMode(mode);
  }

  setCssExportMode(mode: CssExportMode): void {
    this.model.setCssExportMode(mode);
  }

  setRampScheme(scheme: "light" | "dark"): void {
    this.model.setRampScheme(scheme);
  }

  setAuditFilter(filter: AuditFilterMode): void {
    this.model.setAuditFilter(filter);
  }

  setDraft(base: string, value: string): void {
    this.model.setDraftState({ base, value });
  }

  clearDraft(): void {
    this.model.setDraftState(null);
  }

  copyJson(text: string): void {
    void navigator.clipboard.writeText(text);
    this.model.setCopiedJson(true);
    if (this.#jsonCopyTimer !== undefined) {
      globalThis.clearTimeout(this.#jsonCopyTimer);
    }
    this.#jsonCopyTimer = globalThis.setTimeout(() => {
      this.model.setCopiedJson(false);
    }, 1500);
  }

  copyCss(text: string): void {
    void navigator.clipboard.writeText(text);
    this.model.setCopiedCss(true);
    if (this.#cssCopyTimer !== undefined) {
      globalThis.clearTimeout(this.#cssCopyTimer);
    }
    this.#cssCopyTimer = globalThis.setTimeout(() => {
      this.model.setCopiedCss(false);
    }, 1500);
  }
}
