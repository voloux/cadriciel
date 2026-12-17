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

import type { LintConfigOptions } from "../types/lint_config_options.js";

export class LintConfigModel {
  readonly options: LintConfigOptions;

  constructor(options: LintConfigOptions = {}) {
    this.options = options;
  }

  resolveConfig(): OxlintConfig {
    const {
      target = "base",
      root = true,
      typeCheck = false,
      vitest = false,
      strictArchitecture = false,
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

    const combinedOverrides: OxlintOverride[] = [];
    if (strictArchitecture) {
      combinedOverrides.push({
        files: [
          "**/index.{ts,tsx}",
          "**/index.{web,native,electron}.{ts,tsx}",
          "**/domains/*.ts",
          "internal/style/src/{index,oxlint,oxfmt,plugin,cli}.ts",
        ],
        rules: { "oxc/no-barrel-file": "off" },
      });
    }
    if (overrides !== undefined && overrides.length > 0) {
      combinedOverrides.push(...overrides);
    }

    const combinedRules: OxlintConfig["rules"] = {
      ...(strictArchitecture
        ? {
            "voloux/single-declaration-per-file": "error",
            "voloux/file-matches-export": "error",
            "voloux/folder-role-cohesion": "error",
            "voloux/mvc-architecture": "error",
          }
        : undefined),
      ...rules,
    };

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
}
