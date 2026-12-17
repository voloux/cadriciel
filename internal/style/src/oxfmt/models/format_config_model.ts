import { DEFAULT_FORMAT_IGNORES } from "../constants/default_format_ignores.js";
import { defaultJsdocConfig } from "../constants/default_jsdoc_config.js";
import { defaultSortImports } from "../constants/default_sort_imports.js";
import { defaultSortPackageJson } from "../constants/default_sort_package_json.js";
import { formatConfig } from "../constants/format_config.js";

import type { OxfmtConfig } from "oxfmt";

export class FormatConfigModel {
  readonly overrides: Partial<OxfmtConfig>;

  constructor(overrides: Partial<OxfmtConfig> = {}) {
    this.overrides = overrides;
  }

  merge(): OxfmtConfig {
    const merged: OxfmtConfig = { ...formatConfig, ...this.overrides };

    if (this.overrides.ignorePatterns !== undefined) {
      merged.ignorePatterns = [
        ...new Set([...DEFAULT_FORMAT_IGNORES, ...this.overrides.ignorePatterns]),
      ];
    }

    if (this.#isPlainObject(this.overrides.sortImports)) {
      merged.sortImports = { ...defaultSortImports, ...this.overrides.sortImports };
    }

    if (this.#isPlainObject(this.overrides.sortPackageJson)) {
      merged.sortPackageJson = { ...defaultSortPackageJson, ...this.overrides.sortPackageJson };
    }

    if (this.#isPlainObject(this.overrides.jsdoc)) {
      merged.jsdoc = { ...defaultJsdocConfig, ...this.overrides.jsdoc };
    }

    return merged;
  }

  #isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
