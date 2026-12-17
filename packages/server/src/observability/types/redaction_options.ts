import type { RedactionRule } from "./redaction_rule.js";

export interface RedactionOptions {
  readonly maxDepth?: number;
  readonly luhnCheckPan?: boolean;
  readonly customRules?: readonly RedactionRule[];
  readonly sensitiveKeyPatterns?: readonly RegExp[];
}
