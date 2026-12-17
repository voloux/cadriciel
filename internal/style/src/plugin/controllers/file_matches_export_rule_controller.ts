import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class FileMatchesExportRuleController extends BaseRuleController {
  readonly ruleType = "suggestion" as const;
  readonly description =
    "Require non-barrel file basenames to match their primary exported symbol (PascalCase for JSX components, snake_case for non-component files).";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      Program: (program) => {
        const unitModel = new AstUnitModel(context.filename);
        if (unitModel.isBarrelOrExemptFile()) {
          return;
        }

        const exportedUnits = unitModel.collectExportedUnits(program);
        if (exportedUnits.length !== 1) {
          return;
        }

        const primary = exportedUnits[0];
        if (primary === undefined || primary.kind === "default") {
          return;
        }

        const expectedStem = unitModel.isJsxFile()
          ? primary.name
          : AstUnitModel.toSnakeCase(primary.name);

        if (unitModel.stem !== expectedStem) {
          context.report({
            node: primary.node,
            message: `Filename "${unitModel.baseName}" must match its primary export "${primary.name}" (expected stem "${expectedStem}").`,
          });
        }
      },
    };
  }
}
