import type { OxlintConfig, OxlintOverride } from "oxlint";

import type { LintArchitectureOptions } from "./lint_architecture_options.js";
import type { LintPreset } from "./lint_preset.js";
import type { LintTarget } from "./lint_target.js";

export interface LintConfigOptions {
  readonly target?: LintTarget;
  readonly preset?: LintPreset;
  readonly root?: boolean;
  readonly typeCheck?: boolean;
  readonly vitest?: boolean;
  readonly architecture?: LintArchitectureOptions;
  readonly ignores?: readonly string[];
  readonly overrides?: readonly OxlintOverride[];
  readonly rules?: OxlintConfig["rules"];
}
