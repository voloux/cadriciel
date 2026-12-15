import { defineConfig } from "oxfmt";

import type { OxfmtConfig } from "oxfmt";

export const DEFAULT_FORMAT_IGNORES: readonly string[] = [
  "dist/**",
  "build/**",
  "coverage/**",
  ".turbo/**",
  ".next/**",
  "out/**",
  "storybook-static/**",
  "pnpm-lock.yaml",
  "**/*.gen.ts",
  "**/*.generated.ts",
];

const defaultSortImports = {
  order: "asc" as const,
  ignoreCase: true,
  newlinesBetween: true,
  sortSideEffects: false,
  internalPattern: ["@voloux/", "#/", "@/", "~/"],
  groups: [
    "side_effect",
    "side_effect_style",
    "value-builtin",
    "value-external",
    ["value-internal", "value-subpath"],
    ["value-parent", "value-sibling", "value-index"],
    "type-builtin",
    "type-external",
    ["type-internal", "type-subpath"],
    ["type-parent", "type-sibling", "type-index"],
    "style",
    "unknown",
  ],
};

const defaultSortPackageJson = { sortScripts: true };

const defaultJsdoc = {
  capitalizeDescriptions: true,
  commentLineStrategy: "singleLine" as const,
  preferCodeFences: true,
  separateReturnsFromParam: true,
};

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
  jsdoc: defaultJsdoc,
  ignorePatterns: [...DEFAULT_FORMAT_IGNORES],
});

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function createFormatConfig(overrides: Partial<OxfmtConfig> = {}): OxfmtConfig {
  const merged: OxfmtConfig = { ...formatConfig, ...overrides };

  if (overrides.ignorePatterns !== undefined) {
    merged.ignorePatterns = [...new Set([...DEFAULT_FORMAT_IGNORES, ...overrides.ignorePatterns])];
  }

  if (isPlainObject(overrides.sortImports)) {
    merged.sortImports = { ...defaultSortImports, ...overrides.sortImports };
  }

  if (isPlainObject(overrides.sortPackageJson)) {
    merged.sortPackageJson = { ...defaultSortPackageJson, ...overrides.sortPackageJson };
  }

  if (isPlainObject(overrides.jsdoc)) {
    merged.jsdoc = { ...defaultJsdoc, ...overrides.jsdoc };
  }

  return defineConfig(merged);
}

export type { OxfmtConfig };
