import type { ConfigValidationIssue } from "./config-validation-issue.js";
import type { ResolvedVolouxConfig } from "./resolved-voloux-config.js";

export type ConfigValidationResult =
  | { readonly ok: true; readonly config: ResolvedVolouxConfig; readonly issues: readonly [] }
  | {
      readonly ok: false;
      readonly config: null;
      readonly issues: readonly ConfigValidationIssue[];
    };
