import { BANNED_CATCH_ALL_STEMS } from "../constants/banned_catch_all_stems.js";
import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class FolderRoleCohesionRuleController extends BaseRuleController {
  static readonly GROUPED_CONTAINER_PATTERN =
    /\/src\/(?:primitives|surface|motion)\/components\/[^/]+$|\/(?:packages\/ui\/src|apps\/ui-builder\/src|apps\/storybook\/src)\/components\/[^/]+$/;

  readonly ruleType = "suggestion" as const;
  readonly description =
    "Ban catch-all filenames, require module subfolder grouping in component containers, and enforce homogeneous symbol roles inside canonical MVC folders.";

  createVisitor(context: RuleContext): RuleVisitor {
    return {
      Program: (program) => {
        const unitModel = new AstUnitModel(context.filename);
        if (unitModel.filename === undefined) {
          return;
        }

        if (unitModel.parentFolder === "tests") {
          if (!unitModel.isTestFile() && unitModel.baseName !== "tsconfig.json") {
            context.report({
              node: program,
              message: `File "${unitModel.baseName}" inside "tests/" must use a ".test.ts(x)" or ".spec.ts(x)" suffix.`,
            });
          }
          return;
        }

        if (unitModel.isBarrelOrExemptFile()) {
          return;
        }

        if (
          FolderRoleCohesionRuleController.GROUPED_CONTAINER_PATTERN.test(unitModel.normalizedPath)
        ) {
          context.report({
            node: program,
            message: `File "${unitModel.baseName}" must be grouped inside a named module subfolder under "${unitModel.parentFolder}/<module-name>/" rather than placed directly in the container folder.`,
          });
          return;
        }

        if (BANNED_CATCH_ALL_STEMS.has(unitModel.stem)) {
          context.report({
            node: program,
            message: `Catch-all filename "${unitModel.baseName}" is disallowed. Place each unit in its own role-scoped file.`,
          });
          return;
        }

        const exportedUnits = unitModel.collectExportedUnits(program);
        if (exportedUnits.length !== 1) {
          return;
        }
        const primary = exportedUnits[0];
        if (primary === undefined) {
          return;
        }

        switch (unitModel.parentFolder) {
          case "components": {
            const isComponentExport =
              (primary.kind === "function" || primary.kind === "const-function") &&
              AstUnitModel.PASCAL_CASE.test(primary.name) &&
              unitModel.isJsxFile();
            if (!isComponentExport) {
              context.report({
                node: primary.node,
                message: `Files inside "components/" must be .tsx files exporting a PascalCase React component (got "${primary.name}").`,
              });
            }
            break;
          }
          case "models": {
            const isModelClass =
              primary.kind === "class" &&
              (primary.name.endsWith("Model") || primary.name.endsWith("Guard"));
            if (!isModelClass) {
              context.report({
                node: primary.node,
                message: `Files inside "models/" must export a "*Model" or "*Guard" class (got "${primary.name}").`,
              });
            }
            break;
          }
          case "controllers": {
            const isControllerClass =
              primary.kind === "class" && primary.name.endsWith("Controller");
            if (!isControllerClass) {
              context.report({
                node: primary.node,
                message: `Files inside "controllers/" must export a "*Controller" class (got "${primary.name}").`,
              });
            }
            break;
          }
          case "views": {
            const isViewClass = primary.kind === "class" && primary.name.endsWith("View");
            if (!isViewClass) {
              context.report({
                node: primary.node,
                message: `Files inside "views/" must export a "*View" class (got "${primary.name}").`,
              });
            }
            break;
          }
          case "hooks": {
            const isHookExport =
              (primary.kind === "function" || primary.kind === "const-function") &&
              /^use[A-Z]/.test(primary.name);
            if (!isHookExport) {
              context.report({
                node: primary.node,
                message: `Files inside "hooks/" must export a React hook named "use*" (got "${primary.name}").`,
              });
            }
            break;
          }
          case "types": {
            if (primary.kind !== "interface" && primary.kind !== "type") {
              context.report({
                node: primary.node,
                message: `Files inside "types/" must export an interface or type alias (got "${primary.name}").`,
              });
            }
            break;
          }
          case "constants":
          case "presets": {
            if (primary.kind !== "const") {
              context.report({
                node: primary.node,
                message: `Files inside "${unitModel.parentFolder}/" must export a non-function const value (got "${primary.name}").`,
              });
            }
            break;
          }
          case "context": {
            if (primary.kind !== "const" || !primary.name.endsWith("Context")) {
              context.report({
                node: primary.node,
                message: `Files inside "context/" must export a "*Context" constant (got "${primary.name}").`,
              });
            }
            break;
          }
          case "adapters": {
            const isAdapter =
              (primary.kind === "class" ||
                primary.kind === "interface" ||
                primary.kind === "type" ||
                primary.kind === "const") &&
              primary.name.endsWith("Adapter");
            if (!isAdapter) {
              context.report({
                node: primary.node,
                message: `Files inside "adapters/" must export a "*Adapter" symbol (got "${primary.name}").`,
              });
            }
            break;
          }
          case "styles": {
            const isStyleExport =
              primary.kind === "class" ||
              primary.kind === "function" ||
              primary.kind === "const-function";
            if (!isStyleExport) {
              context.report({
                node: primary.node,
                message: `Files inside "styles/" must export a style resolver class or function (got "${primary.name}").`,
              });
            }
            break;
          }
          case "utils": {
            const isUtilExport =
              primary.kind === "class" ||
              primary.kind === "function" ||
              primary.kind === "const-function";
            if (!isUtilExport) {
              context.report({
                node: primary.node,
                message: `Files inside "utils/" must export a helper class or function (got "${primary.name}").`,
              });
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
