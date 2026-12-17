import { DEFAULT_FORMAT_IGNORES } from "../constants/default_format_ignores.js";
import { defaultJsdocConfig } from "../constants/default_jsdoc_config.js";
import { defaultSortImports } from "../constants/default_sort_imports.js";
import { defaultSortPackageJson } from "../constants/default_sort_package_json.js";
import { formatConfig } from "../constants/format_config.js";

import type { OxfmtConfig } from "oxfmt";

import type { FormatConfigOptions } from "../types/format_config_options.js";

export class FormatConfigModel {
  readonly overrides: FormatConfigOptions;

  constructor(overrides: FormatConfigOptions = {}) {
    this.overrides = overrides;
  }

  merge(): OxfmtConfig {
    const { internalPatterns, ...oxfmtOverrides } = this.overrides;
    const merged: OxfmtConfig = { ...formatConfig, ...oxfmtOverrides };

    if (oxfmtOverrides.ignorePatterns !== undefined) {
      merged.ignorePatterns = [
        ...new Set([...DEFAULT_FORMAT_IGNORES, ...oxfmtOverrides.ignorePatterns]),
      ];
    }

    if (typeof oxfmtOverrides.sortImports === "object") {
      const mergedSortImports = { ...defaultSortImports, ...oxfmtOverrides.sortImports };
      if (
        internalPatterns !== undefined &&
        oxfmtOverrides.sortImports.internalPattern === undefined
      ) {
        mergedSortImports.internalPattern = [
          ...new Set([...internalPatterns, ...defaultSortImports.internalPattern]),
        ];
      }
      merged.sortImports = mergedSortImports;
    } else if (oxfmtOverrides.sortImports !== false && internalPatterns !== undefined) {
      merged.sortImports = {
        ...defaultSortImports,
        internalPattern: [...new Set([...internalPatterns, ...defaultSortImports.internalPattern])],
      };
    }

    if (typeof oxfmtOverrides.sortPackageJson === "object") {
      merged.sortPackageJson = { ...defaultSortPackageJson, ...oxfmtOverrides.sortPackageJson };
    }

    if (typeof oxfmtOverrides.jsdoc === "object") {
      merged.jsdoc = { ...defaultJsdocConfig, ...oxfmtOverrides.jsdoc };
    }

    return merged;
  }
}
