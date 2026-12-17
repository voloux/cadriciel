import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class FileNamingRuleController extends BaseRuleController {
  readonly ruleType = "layout" as const;
  readonly description =
    "Enforce PascalCase for component and story .tsx files, snake_case for non-component .ts/.js files, and kebab-case for source directories.";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      Program: (program) => {
        const unitModel = new AstUnitModel(context.filename);
        if (unitModel.isFileNamingExempt()) {
          return;
        }

        for (const segment of unitModel.getSrcDirectorySegments()) {
          if (!AstUnitModel.KEBAB_CASE.test(segment)) {
            context.report({
              node: program,
              message: `Directory segment "${segment}" in "${unitModel.normalizedPath}" must use kebab-case.`,
            });
            return;
          }
        }

        if (unitModel.isStoryFile()) {
          const storyStem = unitModel.baseName.replace(
            /\.stories\.(?:ts|tsx|mts|cts|js|jsx)$/i,
            "",
          );
          if (!AstUnitModel.PASCAL_CASE.test(storyStem)) {
            context.report({
              node: program,
              message: `Story file "${unitModel.baseName}" must use PascalCase (got "${storyStem}").`,
            });
          }
          return;
        }

        if (unitModel.isTestFile()) {
          const testStem = unitModel.baseName.replace(
            /\.(?:test|spec)\.(?:ts|tsx|mts|cts|js|jsx)$/i,
            "",
          );
          if (!AstUnitModel.SNAKE_CASE.test(testStem)) {
            context.report({
              node: program,
              message: `Test file "${unitModel.baseName}" must use snake_case (got "${testStem}").`,
            });
          }
          return;
        }

        if (unitModel.isJsxFile()) {
          if (!AstUnitModel.PASCAL_CASE.test(unitModel.stem)) {
            context.report({
              node: program,
              message: `Component file "${unitModel.baseName}" must use PascalCase matching the component name (got "${unitModel.stem}").`,
            });
          }
          return;
        }

        if (!AstUnitModel.SNAKE_CASE.test(unitModel.stem)) {
          context.report({
            node: program,
            message: `Non-component file "${unitModel.baseName}" must use snake_case (got "${unitModel.stem}").`,
          });
        }
      },
    };
  }
}
