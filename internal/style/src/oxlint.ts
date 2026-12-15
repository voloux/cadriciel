import { defineConfig } from "oxlint";

import { DEFAULT_IGNORES, baseConfig, rootOptions } from "./presets/base.js";
import { nativeReactConfig } from "./presets/native.js";
import { nodeConfig } from "./presets/node.js";
import { universalReactConfig } from "./presets/universal-react.js";
import { vitestConfig } from "./presets/vitest.js";
import { webConfig, webReactConfig } from "./presets/web.js";

import type { OxlintConfig, OxlintOverride } from "oxlint";

export type LintTarget = "base" | "node" | "web" | "web-react" | "native-react" | "universal-react";

export interface LintConfigOptions {
  readonly target?: LintTarget;
  readonly root?: boolean;
  readonly typeCheck?: boolean;
  readonly vitest?: boolean;
  readonly strictArchitecture?: boolean;
  readonly ignores?: readonly string[];
  readonly overrides?: readonly OxlintOverride[];
  readonly rules?: OxlintConfig["rules"];
}

export function createLintConfig(options: LintConfigOptions = {}): OxlintConfig {
  const {
    target = "base",
    root = true,
    typeCheck = false,
    vitest = false,
    strictArchitecture = false,
    ignores,
    overrides,
    rules,
  } = options;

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
      files: ["**/index.{ts,tsx}", "**/index.{web,native}.{ts,tsx}", "**/domains/*.ts"],
      rules: { "oxc/no-barrel-file": "off" },
    });
  }
  if (overrides !== undefined && overrides.length > 0) {
    combinedOverrides.push(...overrides);
  }

  const combinedRules: OxlintConfig["rules"] = {
    ...(strictArchitecture
      ? {
          "voloux/single-exported-unit": "error",
          "voloux/file-matches-export": "error",
          "voloux/folder-role-cohesion": "error",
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

  return defineConfig(config);
}

export {
  DEFAULT_IGNORES,
  baseConfig,
  nativeReactConfig,
  nodeConfig,
  rootOptions,
  universalReactConfig,
  vitestConfig,
  webConfig,
  webReactConfig,
};

export type { OxlintConfig, OxlintOverride };
