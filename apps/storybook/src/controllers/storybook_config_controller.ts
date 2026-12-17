import { ConfigController } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";
import { ContrastAuditController, TokenCompilerController } from "@voloux/ui/tokens";

import { StorybookConfigModel } from "../models/storybook_config_model.ts";

import type { ConfigValidationResult, ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { FlatConfigControls } from "../types/flat_config_controls.js";
import type { StorybookBackdropMode } from "../types/storybook_backdrop_mode.js";
import type { StorybookConfigSnapshot } from "../types/storybook_config_snapshot.js";
import type { StorybookToolbarValues } from "../types/storybook_toolbar_values.js";

export class StorybookConfigController extends BaseController<
  StorybookConfigSnapshot,
  StorybookConfigModel
> {
  static #sharedInstance: StorybookConfigController | undefined = undefined;

  constructor(
    model: StorybookConfigModel = new StorybookConfigModel(
      StorybookConfigController.#readPersistedSnapshot(),
    ),
  ) {
    super(model);
  }

  static getShared(): StorybookConfigController {
    StorybookConfigController.#sharedInstance ??= new StorybookConfigController();
    return StorybookConfigController.#sharedInstance;
  }

  static toFlatControls(resolved: ResolvedVolouxConfig): FlatConfigControls {
    return StorybookConfigModel.toFlatControls(resolved);
  }

  static fromFlatControls(flat: FlatConfigControls): VolouxConfig {
    return StorybookConfigModel.fromFlatControls(flat);
  }

  static buildToolbarControls(values: StorybookToolbarValues): FlatConfigControls {
    return StorybookConfigModel.buildToolbarControls(values);
  }

  static resolveConfig(config: VolouxConfig): ResolvedVolouxConfig {
    return ConfigController.resolve(config);
  }

  static validateConfig(input: unknown): ConfigValidationResult {
    return ConfigController.validate(input);
  }

  static compileTokens(config: VolouxConfig): CompiledTokenSet {
    return TokenCompilerController.compile(ConfigController.resolve(config));
  }

  static auditContrast(tokens: CompiledTokenSet): readonly ContrastAuditEntry[] {
    return ContrastAuditController.audit(tokens);
  }

  static #getSessionStorage(): Storage | undefined {
    try {
      return "sessionStorage" in globalThis ? globalThis.sessionStorage : undefined;
    } catch {
      return undefined;
    }
  }

  static #readPersistedSnapshot(): StorybookConfigSnapshot {
    try {
      const storage = StorybookConfigController.#getSessionStorage();
      if (storage === undefined) {
        return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
      }
      const raw = storage.getItem(StorybookConfigModel.STORAGE_KEY);
      if (raw === null || raw.length === 0) {
        return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) {
        return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
      }
      const backdropPreference: StorybookBackdropMode =
        "backdropPreference" in parsed &&
        StorybookConfigModel.isBackdropMode(parsed.backdropPreference)
          ? parsed.backdropPreference
          : "auto";
      if ("config" in parsed) {
        const validation = ConfigController.validate(parsed.config);
        if (validation.ok) {
          return {
            controls: StorybookConfigModel.toFlatControls(validation.config),
            backdropPreference,
            lastToolbarSignature: undefined,
          };
        }
      }
      return { controls: undefined, backdropPreference, lastToolbarSignature: undefined };
    } catch {
      return { controls: undefined, backdropPreference: "auto", lastToolbarSignature: undefined };
    }
  }

  static #persistSnapshot(snapshot: StorybookConfigSnapshot): void {
    try {
      const storage = StorybookConfigController.#getSessionStorage();
      if (storage === undefined) {
        return;
      }
      if (snapshot.controls === undefined) {
        storage.removeItem(StorybookConfigModel.STORAGE_KEY);
        return;
      }
      const payload = {
        config: StorybookConfigModel.fromFlatControls(snapshot.controls),
        backdropPreference: snapshot.backdropPreference,
      };
      storage.setItem(StorybookConfigModel.STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or sandbox restrictions.
    }
  }

  static #clearPersistedSnapshot(): void {
    try {
      const storage = StorybookConfigController.#getSessionStorage();
      if (storage !== undefined) {
        storage.removeItem(StorybookConfigModel.STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
  }

  getSnapshot(): StorybookConfigSnapshot {
    return this.getState();
  }

  toFlatControls(resolved: ResolvedVolouxConfig): FlatConfigControls {
    return this.model.toFlatControls(resolved);
  }

  fromFlatControls(flat: FlatConfigControls): VolouxConfig {
    return this.model.fromFlatControls(flat);
  }

  syncToolbar(toolbarValues: StorybookToolbarValues): void {
    const result = this.model.syncToolbar(toolbarValues);
    if (result.shouldPersist) {
      StorybookConfigController.#persistSnapshot(result.snapshot);
    }
  }

  setControls(next: FlatConfigControls): void {
    const nextSnapshot = this.model.setControls(next);
    StorybookConfigController.#persistSnapshot(nextSnapshot);
  }

  setBackdropPreference(nextBackdrop: StorybookBackdropMode): void {
    const nextSnapshot = this.model.setBackdropPreference(nextBackdrop);
    StorybookConfigController.#persistSnapshot(nextSnapshot);
  }

  applyJsonConfig(nextConfig: VolouxConfig): void {
    const nextSnapshot = this.model.applyJsonConfig(nextConfig);
    StorybookConfigController.#persistSnapshot(nextSnapshot);
  }

  resetToToolbar(toolbarValues: StorybookToolbarValues): void {
    StorybookConfigController.#clearPersistedSnapshot();
    this.model.resetToToolbar(toolbarValues);
  }
}
