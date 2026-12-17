import type { OxlintConfig, OxlintOverride } from "oxlint";

import type { LintTarget } from "./lint_target.js";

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
