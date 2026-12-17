import { DEFAULT_IGNORES } from "../constants/default_ignores.js";
import { rootOptions } from "../constants/root_options.js";
import { baseConfig } from "../presets/base_config.js";
import { electronReactConfig } from "../presets/electron_react_config.js";
import { nativeReactConfig } from "../presets/native_react_config.js";
import { nodeConfig } from "../presets/node_config.js";
import { universalReactConfig } from "../presets/universal_react_config.js";
import { vitestConfig } from "../presets/vitest_config.js";
import { webConfig } from "../presets/web_config.js";
import { webReactConfig } from "../presets/web_react_config.js";

import type { OxlintConfig, OxlintOverride } from "oxlint";

import type { LintArchitectureOptions } from "../types/lint_architecture_options.js";
import type { LintConfigOptions } from "../types/lint_config_options.js";
import type { LintPreset } from "../types/lint_preset.js";

export class LintConfigModel {
  readonly options: LintConfigOptions;

  constructor(options: LintConfigOptions = {}) {
    this.options = options;
  }

  resolveConfig(): OxlintConfig {
    const {
      target = "base",
      preset = "recommended",
      root = true,
      typeCheck = false,
      vitest = false,
      architecture,
      ignores,
      overrides,
      rules,
    } = this.options;

    const extendsList: OxlintConfig[] = [baseConfig];

    switch (target) {
      case "base": {
        break;
      }
      case "node": {
        extendsList.push(nodeConfig);
        break;
      }
      case "web": {
        extendsList.push(webConfig);
        break;
      }
      case "web-react": {
        extendsList.push(webReactConfig);
        break;
      }
      case "native-react": {
        extendsList.push(nativeReactConfig);
        break;
      }
      case "electron-react": {
        extendsList.push(electronReactConfig);
        break;
      }
      case "universal-react": {
        extendsList.push(universalReactConfig);
        break;
      }
    }

    if (vitest) {
      extendsList.push(vitestConfig);
    }

    const combinedOverrides: OxlintOverride[] = [
      {
        files: ["**/index.{ts,tsx}", "**/index.{web,native,electron}.{ts,tsx}"],
        rules: { "oxc/no-barrel-file": "off" },
      },
    ];

    if (architecture?.barrelPatterns !== undefined && architecture.barrelPatterns.length > 0) {
      combinedOverrides.push({
        files: [...architecture.barrelPatterns],
        rules: {
          "oxc/no-barrel-file": "off",
          "voloux/single-declaration-per-file": "off",
          "voloux/file-matches-export": "off",
          "voloux/folder-role-cohesion": "off",
          "voloux/mvc-architecture": "off",
        },
      });
    }

    if (overrides !== undefined && overrides.length > 0) {
      combinedOverrides.push(...overrides);
    }

    const presetRules = this.#resolvePresetRules(preset, architecture);
    const combinedRules: OxlintConfig["rules"] = { ...presetRules, ...rules };

    const config: OxlintConfig = {
      extends: extendsList,
      ignorePatterns: [...DEFAULT_IGNORES, ...(ignores ?? [])],
    };

    if (root) {
      config.options = typeCheck ? { ...rootOptions, typeCheck: true } : { ...rootOptions };
    }

    if (combinedOverrides.length > 0) {
      config.overrides = combinedOverrides;
    }

    if (Object.keys(combinedRules).length > 0) {
      config.rules = combinedRules;
    }

    return config;
  }

  #resolvePresetRules(
    preset: LintPreset,
    architecture: LintArchitectureOptions | undefined,
  ): NonNullable<OxlintConfig["rules"]> {
    switch (preset) {
      case "recommended": {
        return {
          "voloux/file-naming": "off",
          "voloux/single-declaration-per-file": "off",
          "voloux/file-matches-export": "off",
          "voloux/folder-role-cohesion": "off",
          "voloux/mvc-architecture": "off",
        };
      }
      case "strict": {
        return {
          "voloux/file-naming": "error",
          "voloux/single-declaration-per-file": "error",
          "voloux/file-matches-export": "error",
          "voloux/folder-role-cohesion": "off",
          "voloux/mvc-architecture": "off",
        };
      }
      case "voloux": {
        return {
          "voloux/file-naming": "error",
          "voloux/single-declaration-per-file": "error",
          "voloux/file-matches-export": "error",
          "voloux/folder-role-cohesion": this.#resolveFolderCohesionRule(architecture),
          "voloux/mvc-architecture": "error",
        };
      }
    }
  }

  #resolveFolderCohesionRule(
    architecture: LintArchitectureOptions | undefined,
  ): "error" | ["error", Record<string, readonly string[]>] {
    const ruleOptions: Record<string, readonly string[]> = {};
    if (
      architecture?.groupedContainers !== undefined &&
      architecture.groupedContainers.length > 0
    ) {
      ruleOptions.groupedContainers = [...architecture.groupedContainers];
    }
    if (
      architecture?.bannedCatchAllStems !== undefined &&
      architecture.bannedCatchAllStems.length > 0
    ) {
      ruleOptions.bannedCatchAllStems = [...architecture.bannedCatchAllStems];
    }

    return Object.keys(ruleOptions).length > 0 ? ["error", ruleOptions] : "error";
  }
}
