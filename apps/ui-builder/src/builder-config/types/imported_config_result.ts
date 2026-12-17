import type { ConfigValidationIssue, ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";

export type ImportedConfigResult =
  | { readonly ok: true; readonly config: VolouxConfig; readonly resolved: ResolvedVolouxConfig }
  | {
      readonly ok: false;
      readonly message: string;
      readonly issues: readonly ConfigValidationIssue[];
    };
