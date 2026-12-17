import { ConfigController } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";

import { StorybookConfigController } from "../../../controllers/storybook_config_controller.js";
import { studioTabs } from "../constants/studio_tabs.js";
import { VolouxConfigStudioModel } from "../models/voloux_config_studio_model.js";

import type { VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry, SchemeTokenSet } from "@voloux/ui/tokens";

import type { FlatConfigControls } from "../../../types/flat_config_controls.js";
import type { StudioThemeProfile } from "../../../types/studio_theme_profile.js";
import type { AuditFilter } from "../types/audit_filter.js";
import type { StringControlKey } from "../types/string_control_key.js";
import type { StudioTab } from "../types/studio_tab.js";
import type { VolouxConfigStudioProps } from "../types/voloux_config_studio_props.js";
import type { VolouxConfigStudioState } from "../types/voloux_config_studio_state.js";

export class VolouxConfigStudioController extends BaseController<
  VolouxConfigStudioState,
  VolouxConfigStudioModel
> {
  #props: VolouxConfigStudioProps;
  #copiedJsonTimer: ReturnType<typeof globalThis.setTimeout> | undefined = undefined;
  #copiedCssTimer: ReturnType<typeof globalThis.setTimeout> | undefined = undefined;

  constructor(
    initialProps: VolouxConfigStudioProps,
    model: VolouxConfigStudioModel = new VolouxConfigStudioModel(),
  ) {
    super(model);
    this.#props = initialProps;
  }

  syncProps(props: VolouxConfigStudioProps): void {
    this.#props = props;
  }

  compileTokens(config: VolouxConfig): CompiledTokenSet {
    return VolouxConfigStudioModel.compileTokens(config);
  }

  emitCss(tokens: CompiledTokenSet): string {
    return VolouxConfigStudioModel.emitCss(tokens);
  }

  auditContrast(tokens: CompiledTokenSet): readonly ContrastAuditEntry[] {
    return VolouxConfigStudioModel.auditContrast(tokens);
  }

  filterAuditEntries(
    entries: readonly ContrastAuditEntry[],
    filter: AuditFilter,
    resolvedScheme: "light" | "dark",
  ): readonly ContrastAuditEntry[] {
    return VolouxConfigStudioModel.filterAuditEntries(entries, filter, resolvedScheme);
  }

  getDerivedColorHex(
    key: StringControlKey,
    compiledTokens: CompiledTokenSet,
    activeSchemeTokens: SchemeTokenSet,
  ): string {
    return VolouxConfigStudioModel.getDerivedColorHex(key, compiledTokens, activeSchemeTokens);
  }

  openPanel(): void {
    this.model.setOpen(true);
  }

  closePanel(): void {
    this.model.setOpen(false);
  }

  toggleDockCorner(): void {
    this.model.toggleDockCorner();
  }

  setActiveTab(tab: StudioTab): void {
    this.model.setActiveTab(tab);
  }

  resolveNextTabForKey(currentIndex: number, key: string): StudioTab | undefined {
    let nextIndex: number;
    if (key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % studioTabs.length;
    } else if (key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + studioTabs.length) % studioTabs.length;
    } else if (key === "Home") {
      nextIndex = 0;
    } else if (key === "End") {
      nextIndex = studioTabs.length - 1;
    } else {
      return undefined;
    }
    const nextTab = studioTabs[nextIndex];
    if (nextTab === undefined) {
      return undefined;
    }
    this.model.setActiveTab(nextTab.id);
    return nextTab.id;
  }

  setAuditFilter(filter: AuditFilter): void {
    this.model.setAuditFilter(filter);
  }

  setJsonDraft(draft: string): void {
    this.model.setJsonDraft(draft);
  }

  patchControl<K extends keyof FlatConfigControls>(key: K, value: FlatConfigControls[K]): void {
    this.model.clearJsonEditState();
    this.#props.onChangeControls({ ...this.#props.controls, [key]: value });
  }

  selectThemeProfile(profile: StudioThemeProfile): void {
    this.model.setActiveProfileId(profile.id);
    this.#props.onApplyJsonConfig(profile.config);
  }

  resetPreset(): void {
    this.model.clearJsonEditState();
    this.#props.onResetPreset();
  }

  applyParsedJsonString(source: string): void {
    try {
      const parsed: unknown = JSON.parse(source);
      const validation = ConfigController.validate(parsed);
      if (!validation.ok) {
        const first = validation.issues[0];
        this.model.setJsonError(
          first === undefined ? "Invalid Voloux configuration." : `${first.path}: ${first.message}`,
        );
        return;
      }
      this.model.clearJsonEditState();
      this.#props.onApplyJsonConfig(
        StorybookConfigController.fromFlatControls(
          StorybookConfigController.toFlatControls(validation.config),
        ),
      );
    } catch (error) {
      this.model.setJsonError(error instanceof Error ? error.message : "Unable to parse JSON.");
    }
  }

  applyCurrentJson(formattedJson: string): void {
    const state = this.getState();
    this.applyParsedJsonString(state.jsonDirty ? state.jsonDraft : formattedJson);
  }

  copyJson(formattedJson: string): void {
    if (typeof navigator === "undefined") {
      return;
    }
    void navigator.clipboard.writeText(formattedJson);
    this.model.setCopiedJson(true);
    if (this.#copiedJsonTimer !== undefined) {
      globalThis.clearTimeout(this.#copiedJsonTimer);
    }
    this.#copiedJsonTimer = globalThis.setTimeout(() => {
      this.model.setCopiedJson(false);
      this.#copiedJsonTimer = undefined;
    }, 1500);
  }

  copyCss(compiledCss: string): void {
    if (typeof navigator === "undefined") {
      return;
    }
    void navigator.clipboard.writeText(compiledCss);
    this.model.setCopiedCss(true);
    if (this.#copiedCssTimer !== undefined) {
      globalThis.clearTimeout(this.#copiedCssTimer);
    }
    this.#copiedCssTimer = globalThis.setTimeout(() => {
      this.model.setCopiedCss(false);
      this.#copiedCssTimer = undefined;
    }, 1500);
  }

  downloadJson(formattedJson: string): void {
    const blob = new Blob([formattedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `voloux-${this.#props.controls.preset}.config.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async importJsonFile(file: File): Promise<void> {
    const text = await file.text();
    this.model.setJsonDraft(text);
    this.applyParsedJsonString(text);
  }

  protected override onMount(): void {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (this.getState().open && event.key === "Escape") {
        this.model.setOpen(false);
      }
    };
    globalThis.addEventListener("keydown", handleKeyDown);
    this.registerDisposable(() => {
      globalThis.removeEventListener("keydown", handleKeyDown);
    });
  }

  protected override onUnmount(): void {
    if (this.#copiedJsonTimer !== undefined) {
      globalThis.clearTimeout(this.#copiedJsonTimer);
      this.#copiedJsonTimer = undefined;
    }
    if (this.#copiedCssTimer !== undefined) {
      globalThis.clearTimeout(this.#copiedCssTimer);
      this.#copiedCssTimer = undefined;
    }
  }
}
