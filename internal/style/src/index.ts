export {
  DEFAULT_FORMAT_IGNORES,
  FormatConfigController,
  FormatConfigModel,
  formatConfig,
} from "./oxfmt.js";
export {
  DEFAULT_IGNORES,
  LintConfigController,
  LintConfigModel,
  baseConfig,
  electronReactConfig,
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
