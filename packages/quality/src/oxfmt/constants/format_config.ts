import { defineConfig } from "oxfmt";

import { DEFAULT_FORMAT_IGNORES } from "./default_format_ignores.js";
import { defaultJsdocConfig } from "./default_jsdoc_config.js";
import { defaultSortImports } from "./default_sort_imports.js";
import { defaultSortPackageJson } from "./default_sort_package_json.js";

import type { OxfmtConfig } from "oxfmt";

export const formatConfig: OxfmtConfig = defineConfig({
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: false,
  jsxSingleQuote: false,
  quoteProps: "as-needed",
  trailingComma: "all",
  bracketSpacing: true,
  bracketSameLine: false,
  arrowParens: "always",
  endOfLine: "lf",
  insertFinalNewline: true,
  objectWrap: "collapse",
  proseWrap: "preserve",
  sortImports: defaultSortImports,
  sortPackageJson: defaultSortPackageJson,
  jsdoc: defaultJsdocConfig,
  ignorePatterns: [...DEFAULT_FORMAT_IGNORES],
});
