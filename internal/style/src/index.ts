export { DEFAULT_FORMAT_IGNORES, createFormatConfig, formatConfig } from "./oxfmt.js";
export {
  DEFAULT_IGNORES,
  baseConfig,
  createLintConfig,
  nativeReactConfig,
  nodeConfig,
  rootOptions,
  universalReactConfig,
  vitestConfig,
  webConfig,
  webReactConfig,
} from "./oxlint.js";
export { volouxPlugin } from "./plugin.js";

export type { OxfmtConfig } from "./oxfmt.js";
export type { LintConfigOptions, LintTarget, OxlintConfig, OxlintOverride } from "./oxlint.js";
export type { VolouxPlugin } from "./plugin.js";
