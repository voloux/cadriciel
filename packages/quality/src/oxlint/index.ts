export { DEFAULT_IGNORES } from "./constants/default_ignores.js";
export { rootOptions } from "./constants/root_options.js";
export { LintConfigController } from "./controllers/lint_config_controller.js";
export { LintConfigModel } from "./models/lint_config_model.js";
export { baseConfig } from "./presets/base_config.js";
export { electronReactConfig } from "./presets/electron_react_config.js";
export { nativeReactConfig } from "./presets/native_react_config.js";
export { nodeConfig } from "./presets/node_config.js";
export { universalReactConfig } from "./presets/universal_react_config.js";
export { vitestConfig } from "./presets/vitest_config.js";
export { webConfig } from "./presets/web_config.js";
export { webReactConfig } from "./presets/web_react_config.js";

export type { LintArchitectureOptions } from "./types/lint_architecture_options.js";
export type { LintConfigOptions } from "./types/lint_config_options.js";
export type { LintPreset } from "./types/lint_preset.js";
export type { LintTarget } from "./types/lint_target.js";
export type { RestrictedGlobalEntry } from "./types/restricted_global_entry.js";
export type { OxlintConfig, OxlintOverride } from "oxlint";
