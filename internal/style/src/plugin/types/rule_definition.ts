import type { RuleContext } from "./rule_context.js";
import type { RuleVisitor } from "./rule_visitor.js";

export interface RuleDefinition {
  readonly meta: {
    readonly type: "problem" | "suggestion" | "layout";
    readonly docs: { readonly description: string };
    readonly schema: readonly unknown[];
  };
  readonly create: (context: RuleContext) => RuleVisitor;
}
