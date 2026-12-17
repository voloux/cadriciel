export {
  DEFAULT_FORMAT_IGNORES,
  FormatConfigController,
  FormatConfigModel,
  formatConfig,
} from "./oxfmt/index.js";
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
} from "./oxlint/index.js";
export { volouxPlugin } from "./plugin/index.js";

export type { FormatConfigOptions, OxfmtConfig } from "./oxfmt/index.js";
export type {
  LintArchitectureOptions,
  LintConfigOptions,
  LintPreset,
  LintTarget,
  OxlintConfig,
  OxlintOverride,
} from "./oxlint/index.js";
export type { FolderRoleCohesionOptions, VolouxPlugin } from "./plugin/index.js";
