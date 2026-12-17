import { ConfigController } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";
import { ContrastAuditController, TokenCompilerController } from "@voloux/ui/tokens";

import { defaultBuilderConfig } from "../constants/default_builder_config.ts";
import { BuilderConfigModel } from "../models/builder_config_model.ts";

import type {
  ConfigSchemaNode,
  ResolvedVolouxConfig,
  VolouxConfig,
  VolouxPreset,
} from "@voloux/ui/config";

import type { BuilderBackdropMode } from "../types/builder_backdrop_mode.ts";
import type { BuilderConfigState } from "../types/builder_config_state.ts";
import type { BuilderImportStatus } from "../types/builder_import_status.ts";
import type { BuilderViewportMode } from "../types/builder_viewport_mode.ts";
import type { ImportedConfigResult } from "../types/imported_config_result.ts";

export class BuilderConfigController extends BaseController<
  BuilderConfigState,
  BuilderConfigModel
> {
  constructor(
    model: BuilderConfigModel = new BuilderConfigModel(
      BuilderConfigController.createDefaultState(),
    ),
  ) {
    super(model);
  }

  static createDefaultState(): BuilderConfigState {
    return BuilderConfigController.buildState(defaultBuilderConfig, {
      backdropMode: "auto",
      viewportMode: "full",
      activeBrandId: "voloux",
      importStatus: undefined,
    });
  }

  static buildState(
    config: VolouxConfig,
    options?: {
      readonly backdropMode?: BuilderBackdropMode | undefined;
      readonly viewportMode?: BuilderViewportMode | undefined;
      readonly activeBrandId?: string | undefined;
      readonly importStatus?: BuilderImportStatus | undefined;
    },
  ): BuilderConfigState {
    const resolvedConfig = ConfigController.resolve(config);
    const compiledTokens = TokenCompilerController.compile(resolvedConfig);
    const auditEntries = ContrastAuditController.audit(compiledTokens);
    const failedAuditCount = auditEntries.filter((entry) => !entry.passed).length;

    return {
      config,
      resolvedConfig,
      compiledTokens,
      auditEntries,
      failedAuditCount,
      backdropMode: options?.backdropMode ?? "auto",
      viewportMode: options?.viewportMode ?? "full",
      activeBrandId: options?.activeBrandId,
      importStatus: options?.importStatus,
    };
  }

  static collectSchemaLeafPaths(node: ConfigSchemaNode, prefix = ""): readonly string[] {
    return BuilderConfigModel.collectSchemaLeafPaths(node, prefix);
  }

  static getPathValue(source: unknown, path: string): unknown {
    return BuilderConfigModel.getPathValue(source, path);
  }

  static setPathValue(config: VolouxConfig, path: string, value: unknown): VolouxConfig {
    return BuilderConfigModel.setPathValue(config, path, value);
  }

  static unsetPathValue(config: VolouxConfig, path: string): VolouxConfig {
    return BuilderConfigModel.unsetPathValue(config, path);
  }

  static applyPreset(current: VolouxConfig, nextPreset: VolouxPreset): VolouxConfig {
    return BuilderConfigModel.applyPreset(current, nextPreset);
  }

  static materializeFullConfig(
    resolved: ResolvedVolouxConfig,
    sourceRadiusBase: number,
  ): VolouxConfig {
    return BuilderConfigModel.materializeFullConfig(resolved, sourceRadiusBase);
  }

  static parseImportedJson(rawJson: string): ImportedConfigResult {
    return BuilderConfigModel.parseImportedJson(rawJson);
  }

  protected override onMount(): void {
    this.hydrateFromStorage();
  }

  hydrateFromStorage(): void {
    if (!("localStorage" in globalThis)) {
      return;
    }
    try {
      const raw = globalThis.localStorage.getItem(BuilderConfigModel.STORAGE_KEY);
      if (raw === null || raw.length === 0) {
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) {
        return;
      }
      let config = defaultBuilderConfig;
      let activeBrandId: string | undefined = "voloux";
      if ("config" in parsed) {
        const imported = BuilderConfigModel.parseImportedJson(JSON.stringify(parsed.config));
        if (imported.ok) {
          config = imported.config;
          activeBrandId = undefined;
        }
      }
      const backdropMode =
        "backdropMode" in parsed && BuilderConfigModel.isBackdropMode(parsed.backdropMode)
          ? parsed.backdropMode
          : "auto";
      const viewportMode =
        "viewportMode" in parsed && BuilderConfigModel.isViewportMode(parsed.viewportMode)
          ? parsed.viewportMode
          : "full";
      this.model.replaceSnapshot(
        BuilderConfigController.buildState(config, {
          backdropMode,
          viewportMode,
          activeBrandId,
          importStatus: undefined,
        }),
      );
    } catch {
      // Ignore malformed storage or sandbox restrictions.
    }
  }

  setBackdropMode(next: BuilderBackdropMode): void {
    this.model.setBackdropMode(next);
    this.#persistCurrentState();
  }

  setViewportMode(next: BuilderViewportMode): void {
    this.model.setViewportMode(next);
    this.#persistCurrentState();
  }

  selectPreset(nextPreset: VolouxPreset): void {
    const current = this.model.getState();
    const nextConfig = BuilderConfigModel.applyPreset(current.config, nextPreset);
    this.#commitConfig(nextConfig, undefined, undefined);
  }

  setFieldValue(path: string, value: unknown): void {
    const current = this.model.getState();
    let nextConfig: VolouxConfig;
    if (path === "preset" && typeof value === "string") {
      const candidate = BuilderConfigModel.setPathValue(current.config, "preset", value);
      nextConfig = BuilderConfigModel.applyPreset(current.config, candidate.preset);
    } else if (path === "motion.profile") {
      const clearedSprings = BuilderConfigModel.unsetPathValue(current.config, "motion.springs");
      const clearedDuration = BuilderConfigModel.unsetPathValue(
        clearedSprings,
        "motion.durationScale",
      );
      nextConfig = BuilderConfigModel.setPathValue(clearedDuration, path, value);
    } else {
      nextConfig = BuilderConfigModel.setPathValue(current.config, path, value);
    }
    this.#commitConfig(nextConfig, undefined, undefined);
  }

  unsetFieldValue(path: string): void {
    const current = this.model.getState();
    const segments = path.split(".");
    const nextConfig =
      segments.length === 4 && segments[0] === "motion" && segments[1] === "springs"
        ? BuilderConfigModel.unsetPathValue(current.config, `motion.springs.${segments[2] ?? ""}`)
        : BuilderConfigModel.unsetPathValue(current.config, path);
    this.#commitConfig(nextConfig, undefined, undefined);
  }

  selectBrandTheme(brandId: string, nextConfig: VolouxConfig): void {
    this.#commitConfig(nextConfig, brandId, undefined);
  }

  importJsonString(rawJson: string, sourceLabel?: string): boolean {
    const result = BuilderConfigModel.parseImportedJson(rawJson);
    if (!result.ok) {
      this.model.setImportStatus({ kind: "error", message: result.message, issues: result.issues });
      return false;
    }
    const status: BuilderImportStatus = {
      kind: "success",
      message:
        sourceLabel !== undefined && sourceLabel.length > 0
          ? `Imported ${sourceLabel} (${result.config.preset})`
          : `Applied valid Voloux config (${result.config.preset})`,
    };
    this.#commitConfig(result.config, undefined, status);
    return true;
  }

  clearImportStatus(): void {
    this.model.setImportStatus(undefined);
  }

  resetConfig(): void {
    this.model.replaceSnapshot(BuilderConfigController.createDefaultState());
    this.#clearPersistedState();
  }

  buildExportJson(mode: "clean" | "full"): string {
    const current = this.model.getState();
    const payload =
      mode === "full"
        ? BuilderConfigModel.materializeFullConfig(
            current.resolvedConfig,
            current.config.geometry.radiusBase,
          )
        : current.config;
    return `${JSON.stringify(payload, undefined, 2)}\n`;
  }

  #commitConfig(
    nextConfig: VolouxConfig,
    activeBrandId: string | undefined,
    importStatus: BuilderImportStatus | undefined,
  ): void {
    const resolvedConfig = ConfigController.resolve(nextConfig);
    const compiledTokens = TokenCompilerController.compile(resolvedConfig);
    const auditEntries = ContrastAuditController.audit(compiledTokens);
    this.model.updateConfigSnapshot(
      nextConfig,
      resolvedConfig,
      compiledTokens,
      auditEntries,
      activeBrandId,
      importStatus,
    );
    this.#persistCurrentState();
  }

  #persistCurrentState(): void {
    if (!("localStorage" in globalThis)) {
      return;
    }
    const current = this.model.getState();
    try {
      globalThis.localStorage.setItem(
        BuilderConfigModel.STORAGE_KEY,
        JSON.stringify({
          config: current.config,
          backdropMode: current.backdropMode,
          viewportMode: current.viewportMode,
        }),
      );
    } catch {
      // Ignore storage quota or sandbox restrictions.
    }
  }

  #clearPersistedState(): void {
    if (!("localStorage" in globalThis)) {
      return;
    }
    try {
      globalThis.localStorage.removeItem(BuilderConfigModel.STORAGE_KEY);
    } catch {
      // Ignore storage restrictions.
    }
  }
}
