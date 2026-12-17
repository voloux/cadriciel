import { AstUnitModel } from "../models/ast_unit_model.js";
import { BaseRuleController } from "./base_rule_controller.js";

import type { ArrayPatternNode } from "../types/array_pattern_node.js";
import type { AssignmentPatternNode } from "../types/assignment_pattern_node.js";
import type { AstNode } from "../types/ast_node.js";
import type { BindingKind } from "../types/binding_kind.js";
import type { ClassMemberNode } from "../types/class_member_node.js";
import type { IdentifierNode } from "../types/identifier_node.js";
import type { ObjectPatternNode } from "../types/object_pattern_node.js";
import type { PrivateIdentifierNode } from "../types/private_identifier_node.js";
import type { PropertyNode } from "../types/property_node.js";
import type { RestElementNode } from "../types/rest_element_node.js";
import type { RuleContext } from "../types/rule_context.js";
import type { RuleVisitor } from "../types/rule_visitor.js";

export class NamingConventionRuleController extends BaseRuleController {
  readonly ruleType = "suggestion" as const;
  readonly description =
    "Enforce consistent TypeScript naming conventions for types, interfaces, classes, generics, functions, variables, and class members.";

  createVisitor(context: RuleContext): RuleVisitor {
    const unitModel = new AstUnitModel(context.filename);
    const allowPascalCaseFunctions = unitModel.isJsxFile();

    return {
      TSInterfaceDeclaration: (node) => {
        if (node.id === null) {
          return;
        }
        const { name } = node.id;
        if (!AstUnitModel.PASCAL_CASE.test(name)) {
          context.report({ node: node.id, message: `Interface "${name}" must use PascalCase.` });
          return;
        }
        if (AstUnitModel.HUNGARIAN_INTERFACE_PREFIX.test(name)) {
          context.report({
            node: node.id,
            message: `Interface "${name}" must not use a Hungarian "I" prefix.`,
          });
        }
      },

      TSTypeAliasDeclaration: (node) => {
        if (node.id !== null && !AstUnitModel.PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Type alias "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      ClassDeclaration: (node) => {
        if (node.id !== null && !AstUnitModel.PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Class "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      ClassExpression: (node) => {
        if (node.id !== null && !AstUnitModel.PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Class "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      TSTypeParameter: (node) => {
        const paramName = typeof node.name === "string" ? node.name : node.name.name;
        if (!AstUnitModel.PASCAL_CASE.test(paramName)) {
          context.report({
            node,
            message: `Type parameter "${paramName}" must use PascalCase (or a single uppercase letter).`,
          });
        }
      },

      FunctionDeclaration: (node) => {
        this.#checkFunctionName(context, node.id, allowPascalCaseFunctions);
        this.#checkFunctionParams(context, node.params);
      },

      TSDeclareFunction: (node) => {
        this.#checkFunctionName(context, node.id, allowPascalCaseFunctions);
        this.#checkFunctionParams(context, node.params);
      },

      FunctionExpression: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      TSEmptyBodyFunctionExpression: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      ArrowFunctionExpression: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      TSMethodSignature: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      TSCallSignatureDeclaration: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      TSConstructSignatureDeclaration: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      TSFunctionType: (node) => {
        this.#checkFunctionParams(context, node.params);
      },

      VariableDeclaration: (node) => {
        const kind: BindingKind = node.kind === "const" ? "const" : "variable";
        for (const declarator of node.declarations) {
          this.#checkBindingPattern(context, declarator.id, kind);
        }
      },

      MethodDefinition: (node) => {
        this.#checkMethodKey(context, node);
      },

      TSAbstractMethodDefinition: (node) => {
        this.#checkMethodKey(context, node);
      },

      PropertyDefinition: (node) => {
        this.#checkPropertyKey(context, node);
      },

      TSAbstractPropertyDefinition: (node) => {
        this.#checkPropertyKey(context, node);
      },

      AccessorProperty: (node) => {
        this.#checkPropertyKey(context, node);
      },
    };
  }

  #isIdentifierNode(node: AstNode): node is IdentifierNode {
    return node.type === "Identifier";
  }

  #isPrivateIdentifierNode(node: AstNode): node is PrivateIdentifierNode {
    return node.type === "PrivateIdentifier";
  }

  #isAssignmentPatternNode(node: AstNode): node is AssignmentPatternNode {
    return node.type === "AssignmentPattern";
  }

  #isRestElementNode(node: AstNode): node is RestElementNode {
    return node.type === "RestElement";
  }

  #isArrayPatternNode(node: AstNode): node is ArrayPatternNode {
    return node.type === "ArrayPattern";
  }

  #isObjectPatternNode(node: AstNode): node is ObjectPatternNode {
    return node.type === "ObjectPattern";
  }

  #isPropertyNode(node: AstNode): node is PropertyNode {
    return node.type === "Property";
  }

  #checkIdentifierBinding(
    context: RuleContext,
    identifier: IdentifierNode,
    kind: BindingKind,
  ): void {
    const { name } = identifier;
    if (kind === "param" && name === "this") {
      return;
    }

    if (kind === "const") {
      const isValid =
        AstUnitModel.OPTIONAL_UNDERSCORE_CAMEL_CASE.test(name) ||
        AstUnitModel.UPPER_SNAKE_CASE.test(name) ||
        AstUnitModel.PASCAL_CASE.test(name);
      if (!isValid) {
        context.report({
          node: identifier,
          message: `Constant "${name}" must use camelCase, UPPER_SNAKE_CASE, or PascalCase.`,
        });
      }
      return;
    }

    if (!AstUnitModel.OPTIONAL_UNDERSCORE_CAMEL_CASE.test(name)) {
      context.report({
        node: identifier,
        message:
          kind === "param"
            ? `Parameter "${name}" must use camelCase (or _camelCase when intentionally unused).`
            : `Variable "${name}" must use camelCase.`,
      });
    }
  }

  #checkBindingPattern(context: RuleContext, pattern: AstNode, kind: BindingKind): void {
    if (this.#isIdentifierNode(pattern)) {
      this.#checkIdentifierBinding(context, pattern, kind);
      return;
    }
    if (this.#isAssignmentPatternNode(pattern)) {
      this.#checkBindingPattern(context, pattern.left, kind);
      return;
    }
    if (this.#isRestElementNode(pattern)) {
      this.#checkBindingPattern(context, pattern.argument, kind);
      return;
    }
    if (this.#isArrayPatternNode(pattern)) {
      for (const element of pattern.elements) {
        if (element !== null) {
          this.#checkBindingPattern(context, element, kind);
        }
      }
      return;
    }
    if (this.#isObjectPatternNode(pattern)) {
      for (const property of pattern.properties) {
        if (this.#isRestElementNode(property)) {
          this.#checkBindingPattern(context, property.argument, kind);
        } else if (this.#isPropertyNode(property) && !property.shorthand) {
          this.#checkBindingPattern(context, property.value, kind);
        }
      }
    }
  }

  #checkFunctionParams(context: RuleContext, params: readonly AstNode[]): void {
    for (const param of params) {
      this.#checkBindingPattern(context, param, "param");
    }
  }

  #checkFunctionName(
    context: RuleContext,
    id: IdentifierNode | null | undefined,
    allowPascalCaseFunctions: boolean,
  ): void {
    if (id === null || id === undefined) {
      return;
    }
    const { name } = id;
    const isValid =
      AstUnitModel.CAMEL_CASE.test(name) ||
      (allowPascalCaseFunctions && AstUnitModel.PASCAL_CASE.test(name));
    if (!isValid) {
      context.report({
        node: id,
        message: allowPascalCaseFunctions
          ? `Function "${name}" must use camelCase (or PascalCase for JSX components).`
          : `Function "${name}" must use camelCase.`,
      });
    }
  }

  #checkMethodKey(context: RuleContext, node: ClassMemberNode): void {
    if (node.computed) {
      return;
    }
    if (!this.#isIdentifierNode(node.key) && !this.#isPrivateIdentifierNode(node.key)) {
      return;
    }
    const { name } = node.key;
    if (name === "constructor") {
      return;
    }
    if (!AstUnitModel.CAMEL_CASE.test(name)) {
      context.report({ node: node.key, message: `Class method "${name}" must use camelCase.` });
    }
  }

  #checkPropertyKey(context: RuleContext, node: ClassMemberNode): void {
    if (node.computed) {
      return;
    }
    if (!this.#isIdentifierNode(node.key) && !this.#isPrivateIdentifierNode(node.key)) {
      return;
    }
    const { name } = node.key;
    const allowUpperSnake = node.static === true && node.readonly === true;
    const isValid =
      AstUnitModel.CAMEL_CASE.test(name) ||
      (allowUpperSnake && AstUnitModel.UPPER_SNAKE_CASE.test(name));
    if (!isValid) {
      context.report({
        node: node.key,
        message: allowUpperSnake
          ? `Static readonly property "${name}" must use camelCase or UPPER_SNAKE_CASE.`
          : `Class property "${name}" must use camelCase.`,
      });
    }
  }
}
