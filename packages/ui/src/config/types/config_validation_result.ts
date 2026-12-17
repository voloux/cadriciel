import type { ConfigValidationIssue } from "./config_validation_issue.js";
import type { ResolvedVolouxConfig } from "./resolved_voloux_config.js";

export type ConfigValidationResult =
  | { readonly ok: true; readonly config: ResolvedVolouxConfig; readonly issues: readonly [] }
  | {
      readonly ok: false;
      readonly config: null;
      readonly issues: readonly ConfigValidationIssue[];
    };
