import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class SingleDeclarationRuleController extends BaseRuleController {
  readonly ruleType = "suggestion" as const;
  readonly description =
    "Enforce at most one top-level declaration (function, class, component, interface, type, or constant) per non-barrel code file.";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      Program: (program) => {
        const unitModel = new AstUnitModel(context.filename);
        if (unitModel.isBarrelOrExemptFile()) {
          return;
        }
        const declarations = unitModel.collectAllDeclarations(program);
        if (declarations.length > 1) {
          const extra = declarations[1];
          if (extra !== undefined) {
            context.report({
              node: extra.node,
              message: `File declares ${declarations.length} top-level units (${declarations.map((unit) => unit.name).join(", ")}). Each code file must declare at most one function, class, component, interface, type, or constant.`,
            });
          }
        }
      },
    };
  }
}
