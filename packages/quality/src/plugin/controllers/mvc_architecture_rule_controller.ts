import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class MvcArchitectureRuleController extends BaseRuleController {
  static readonly MODEL_FORBIDDEN_PACKAGES = /^(?:react|react-dom|react-native|electron)(?:\/|$)/;
  static readonly MODEL_FORBIDDEN_SEGMENTS =
    /(?:^|\/)(?:components|views|controllers|hooks)(?:\/|$)/;
  static readonly CONTROLLER_FORBIDDEN_SEGMENTS = /(?:^|\/)(?:components|views)(?:\/|$)/;
  static readonly VIEW_FORBIDDEN_SEGMENTS = /(?:^|\/)controllers(?:\/|$)/;
  static readonly COMPONENT_FORBIDDEN_SEGMENTS = /(?:^|\/)models(?:\/|$)/;

  readonly ruleType = "problem" as const;
  readonly description =
    "Strictly enforce MVC layer boundaries across models/, controllers/, views/, and components/.";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      Program: (program) => {
        const unitModel = new AstUnitModel(context.filename);
        if (unitModel.isBarrelOrExemptFile()) {
          return;
        }

        const imports = unitModel.collectImports(program);

        switch (unitModel.parentFolder) {
          case "models": {
            if (unitModel.isJsxFile()) {
              context.report({
                node: program,
                message: `Model file "${unitModel.baseName}" must not use JSX (.tsx/.jsx). Models belong strictly to the data/domain layer.`,
              });
            }
            for (const entry of imports) {
              if (
                MvcArchitectureRuleController.MODEL_FORBIDDEN_PACKAGES.test(entry.source) ||
                MvcArchitectureRuleController.MODEL_FORBIDDEN_SEGMENTS.test(entry.source)
              ) {
                context.report({
                  node: entry.node,
                  message: `MVC violation in model "${unitModel.baseName}": models must not import from "${entry.source}".`,
                });
              }
            }
            break;
          }
          case "controllers": {
            if (unitModel.isJsxFile()) {
              context.report({
                node: program,
                message: `Controller file "${unitModel.baseName}" must be a .ts file with no JSX. Controllers must not render views.`,
              });
            }
            for (const entry of imports) {
              if (MvcArchitectureRuleController.CONTROLLER_FORBIDDEN_SEGMENTS.test(entry.source)) {
                context.report({
                  node: entry.node,
                  message: `MVC violation in controller "${unitModel.baseName}": controllers must not import from view/component layer "${entry.source}".`,
                });
              }
            }
            break;
          }
          case "views": {
            for (const entry of imports) {
              if (MvcArchitectureRuleController.VIEW_FORBIDDEN_SEGMENTS.test(entry.source)) {
                context.report({
                  node: entry.node,
                  message: `MVC violation in view "${unitModel.baseName}": non-UI views must not import from controllers ("${entry.source}").`,
                });
              }
            }
            break;
          }
          case "components": {
            for (const entry of imports) {
              if (
                !entry.isTypeOnly &&
                MvcArchitectureRuleController.COMPONENT_FORBIDDEN_SEGMENTS.test(entry.source)
              ) {
                context.report({
                  node: entry.node,
                  message: `MVC violation in component view "${unitModel.baseName}": views must not value-import models directly ("${entry.source}"). Bind state through a Controller instead.`,
                });
              }
            }
            break;
          }
          default: {
            break;
          }
        }
      },
    };
  }
}
