import type { RuleContext } from "../types/rule_context.js";
import type { RuleDefinition } from "../types/rule_definition.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export abstract class BaseRuleController {
  abstract readonly ruleType: "problem" | "suggestion" | "layout";
  abstract readonly description: string;
  readonly schema: readonly unknown[] = [];

  abstract createVisitor(context: RuleContext): RuleVisitor;

  toRuleDefinition(): RuleDefinition {
    return {
      meta: { type: this.ruleType, docs: { description: this.description }, schema: this.schema },
      create: (context: RuleContext): RuleVisitor => this.createVisitor(context),
    };
  }
}
