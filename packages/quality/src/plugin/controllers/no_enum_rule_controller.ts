import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class NoEnumRuleController extends BaseRuleController {
  readonly ruleType = "suggestion" as const;
  readonly description =
    "Disallow TypeScript enum declarations in favor of string literal union types or as-const objects.";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      TSEnumDeclaration: (node) => {
        context.report({
          node,
          message:
            "Do not declare TypeScript enums. Use a string literal union type or an `as const` object instead for erasableSyntaxOnly and zero-runtime compatibility across Node and Web.",
        });
      },
    };
  }
}
