interface AstNode {
  readonly type: string;
}

interface IdentifierNode extends AstNode {
  readonly type: "Identifier";
  readonly name: string;
}

interface PrivateIdentifierNode extends AstNode {
  readonly type: "PrivateIdentifier";
  readonly name: string;
}

interface NamedDeclarationNode extends AstNode {
  readonly id: IdentifierNode | null;
}

interface TypeParameterNode extends AstNode {
  readonly name: string | IdentifierNode;
}

interface VariableDeclaratorNode extends AstNode {
  readonly id: AstNode;
  readonly init?: AstNode | null;
}

interface VariableDeclarationNode extends AstNode {
  readonly kind: "const" | "let" | "var" | "using" | "await using";
  readonly declarations: readonly VariableDeclaratorNode[];
}

interface ClassMemberNode extends AstNode {
  readonly computed: boolean;
  readonly key: AstNode;
  readonly static?: boolean;
  readonly readonly?: boolean;
}

interface AssignmentPatternNode extends AstNode {
  readonly type: "AssignmentPattern";
  readonly left: AstNode;
}

interface RestElementNode extends AstNode {
  readonly type: "RestElement";
  readonly argument: AstNode;
}

interface ArrayPatternNode extends AstNode {
  readonly type: "ArrayPattern";
  readonly elements: ReadonlyArray<AstNode | null>;
}

interface PropertyNode extends AstNode {
  readonly type: "Property";
  readonly shorthand: boolean;
  readonly value: AstNode;
}

interface ObjectPatternNode extends AstNode {
  readonly type: "ObjectPattern";
  readonly properties: readonly AstNode[];
}

interface FunctionLikeNode extends AstNode {
  readonly id?: IdentifierNode | null;
  readonly params: readonly AstNode[];
}

interface ExportSpecifierNode extends AstNode {
  readonly type: "ExportSpecifier";
  readonly exported: IdentifierNode | AstNode;
}

interface ExportNamedDeclarationNode extends AstNode {
  readonly type: "ExportNamedDeclaration";
  readonly declaration?: AstNode | null;
  readonly specifiers?: readonly ExportSpecifierNode[];
  readonly source?: AstNode | null;
}

interface ExportDefaultDeclarationNode extends AstNode {
  readonly type: "ExportDefaultDeclaration";
  readonly declaration: AstNode;
}

interface ProgramNode extends AstNode {
  readonly type: "Program";
  readonly body: readonly AstNode[];
}

interface RuleReportDescriptor {
  readonly node: AstNode;
  readonly message: string;
}

interface RuleContext {
  readonly filename?: string;
  readonly report: (descriptor: RuleReportDescriptor) => void;
}

interface RuleVisitor {
  readonly Program?: (node: ProgramNode) => void;
  readonly TSEnumDeclaration?: (node: AstNode) => void;
  readonly TSInterfaceDeclaration?: (node: NamedDeclarationNode) => void;
  readonly TSTypeAliasDeclaration?: (node: NamedDeclarationNode) => void;
  readonly ClassDeclaration?: (node: NamedDeclarationNode) => void;
  readonly ClassExpression?: (node: NamedDeclarationNode) => void;
  readonly TSTypeParameter?: (node: TypeParameterNode) => void;
  readonly FunctionDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSDeclareFunction?: (node: FunctionLikeNode) => void;
  readonly FunctionExpression?: (node: FunctionLikeNode) => void;
  readonly TSEmptyBodyFunctionExpression?: (node: FunctionLikeNode) => void;
  readonly ArrowFunctionExpression?: (node: FunctionLikeNode) => void;
  readonly TSMethodSignature?: (node: FunctionLikeNode) => void;
  readonly TSCallSignatureDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSConstructSignatureDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSFunctionType?: (node: FunctionLikeNode) => void;
  readonly VariableDeclaration?: (node: VariableDeclarationNode) => void;
  readonly MethodDefinition?: (node: ClassMemberNode) => void;
  readonly TSAbstractMethodDefinition?: (node: ClassMemberNode) => void;
  readonly PropertyDefinition?: (node: ClassMemberNode) => void;
  readonly TSAbstractPropertyDefinition?: (node: ClassMemberNode) => void;
  readonly AccessorProperty?: (node: ClassMemberNode) => void;
}

interface RuleDefinition {
  readonly meta: {
    readonly type: "problem" | "suggestion" | "layout";
    readonly docs: { readonly description: string };
    readonly schema: readonly unknown[];
  };
  readonly create: (context: RuleContext) => RuleVisitor;
}

export interface VolouxPlugin {
  readonly meta: { readonly name: string; readonly version: string };
  readonly rules: {
    readonly "no-enum": RuleDefinition;
    readonly "naming-convention": RuleDefinition;
    readonly "single-exported-unit": RuleDefinition;
    readonly "file-matches-export": RuleDefinition;
    readonly "folder-role-cohesion": RuleDefinition;
  };
}

type BindingKind = "const" | "variable" | "param";

const PASCAL_CASE = /^[A-Z][a-zA-Z0-9]*$/;
const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;
const OPTIONAL_UNDERSCORE_CAMEL_CASE = /^_?[a-z][a-zA-Z0-9]*$/;
const UPPER_SNAKE_CASE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const HUNGARIAN_INTERFACE_PREFIX = /^I[A-Z][a-z]/;

function isIdentifierNode(node: AstNode): node is IdentifierNode {
  return node.type === "Identifier";
}

function isPrivateIdentifierNode(node: AstNode): node is PrivateIdentifierNode {
  return node.type === "PrivateIdentifier";
}

function isAssignmentPatternNode(node: AstNode): node is AssignmentPatternNode {
  return node.type === "AssignmentPattern";
}

function isRestElementNode(node: AstNode): node is RestElementNode {
  return node.type === "RestElement";
}

function isArrayPatternNode(node: AstNode): node is ArrayPatternNode {
  return node.type === "ArrayPattern";
}

function isObjectPatternNode(node: AstNode): node is ObjectPatternNode {
  return node.type === "ObjectPattern";
}

function isPropertyNode(node: AstNode): node is PropertyNode {
  return node.type === "Property";
}

function isJsxFile(filename: string | undefined): boolean {
  if (filename === undefined) {
    return false;
  }

  const normalized = filename.toLowerCase();
  return normalized.endsWith(".tsx") || normalized.endsWith(".jsx");
}

function checkIdentifierBinding(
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
      OPTIONAL_UNDERSCORE_CAMEL_CASE.test(name) ||
      UPPER_SNAKE_CASE.test(name) ||
      PASCAL_CASE.test(name);
    if (!isValid) {
      context.report({
        node: identifier,
        message: `Constant "${name}" must use camelCase, UPPER_SNAKE_CASE, or PascalCase.`,
      });
    }
    return;
  }

  if (!OPTIONAL_UNDERSCORE_CAMEL_CASE.test(name)) {
    context.report({
      node: identifier,
      message:
        kind === "param"
          ? `Parameter "${name}" must use camelCase (or _camelCase when intentionally unused).`
          : `Variable "${name}" must use camelCase.`,
    });
  }
}

function checkBindingPattern(context: RuleContext, pattern: AstNode, kind: BindingKind): void {
  if (isIdentifierNode(pattern)) {
    checkIdentifierBinding(context, pattern, kind);
    return;
  }

  if (isAssignmentPatternNode(pattern)) {
    checkBindingPattern(context, pattern.left, kind);
    return;
  }

  if (isRestElementNode(pattern)) {
    checkBindingPattern(context, pattern.argument, kind);
    return;
  }

  if (isArrayPatternNode(pattern)) {
    for (const element of pattern.elements) {
      if (element !== null) {
        checkBindingPattern(context, element, kind);
      }
    }
    return;
  }

  if (isObjectPatternNode(pattern)) {
    for (const property of pattern.properties) {
      if (isRestElementNode(property)) {
        checkBindingPattern(context, property.argument, kind);
      } else if (isPropertyNode(property) && !property.shorthand) {
        checkBindingPattern(context, property.value, kind);
      }
    }
  }
}

function checkFunctionParams(context: RuleContext, params: readonly AstNode[]): void {
  for (const param of params) {
    checkBindingPattern(context, param, "param");
  }
}

function checkFunctionName(
  context: RuleContext,
  id: IdentifierNode | null | undefined,
  allowPascalCaseFunctions: boolean,
): void {
  if (id === null || id === undefined) {
    return;
  }

  const { name } = id;
  const isValid = CAMEL_CASE.test(name) || (allowPascalCaseFunctions && PASCAL_CASE.test(name));
  if (!isValid) {
    context.report({
      node: id,
      message: allowPascalCaseFunctions
        ? `Function "${name}" must use camelCase (or PascalCase for JSX components).`
        : `Function "${name}" must use camelCase.`,
    });
  }
}

function checkMethodKey(context: RuleContext, node: ClassMemberNode): void {
  if (node.computed) {
    return;
  }

  if (!isIdentifierNode(node.key) && !isPrivateIdentifierNode(node.key)) {
    return;
  }

  const { name } = node.key;
  if (name === "constructor") {
    return;
  }

  if (!CAMEL_CASE.test(name)) {
    context.report({ node: node.key, message: `Class method "${name}" must use camelCase.` });
  }
}

function checkPropertyKey(context: RuleContext, node: ClassMemberNode): void {
  if (node.computed) {
    return;
  }

  if (!isIdentifierNode(node.key) && !isPrivateIdentifierNode(node.key)) {
    return;
  }

  const { name } = node.key;
  const allowUpperSnake = node.static === true && node.readonly === true;
  const isValid = CAMEL_CASE.test(name) || (allowUpperSnake && UPPER_SNAKE_CASE.test(name));
  if (!isValid) {
    context.report({
      node: node.key,
      message: allowUpperSnake
        ? `Static readonly property "${name}" must use camelCase or UPPER_SNAKE_CASE.`
        : `Class property "${name}" must use camelCase.`,
    });
  }
}

const noEnumRule: RuleDefinition = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow TypeScript enum declarations in favor of string literal union types or as-const objects.",
    },
    schema: [],
  },
  create: (context) => ({
    TSEnumDeclaration: (node) => {
      context.report({
        node,
        message:
          "Do not declare TypeScript enums. Use a string literal union type or an `as const` object instead for erasableSyntaxOnly and zero-runtime compatibility across Node and Web.",
      });
    },
  }),
};

const namingConventionRule: RuleDefinition = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Enforce consistent TypeScript naming conventions for types, interfaces, classes, generics, functions, variables, and class members.",
    },
    schema: [],
  },
  create: (context) => {
    const allowPascalCaseFunctions = isJsxFile(context.filename);

    return {
      TSInterfaceDeclaration: (node) => {
        if (node.id === null) {
          return;
        }

        const { name } = node.id;
        if (!PASCAL_CASE.test(name)) {
          context.report({ node: node.id, message: `Interface "${name}" must use PascalCase.` });
          return;
        }

        if (HUNGARIAN_INTERFACE_PREFIX.test(name)) {
          context.report({
            node: node.id,
            message: `Interface "${name}" must not use a Hungarian "I" prefix.`,
          });
        }
      },

      TSTypeAliasDeclaration: (node) => {
        if (node.id !== null && !PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Type alias "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      ClassDeclaration: (node) => {
        if (node.id !== null && !PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Class "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      ClassExpression: (node) => {
        if (node.id !== null && !PASCAL_CASE.test(node.id.name)) {
          context.report({
            node: node.id,
            message: `Class "${node.id.name}" must use PascalCase.`,
          });
        }
      },

      TSTypeParameter: (node) => {
        const paramName = typeof node.name === "string" ? node.name : node.name.name;
        if (!PASCAL_CASE.test(paramName)) {
          context.report({
            node,
            message: `Type parameter "${paramName}" must use PascalCase (or a single uppercase letter).`,
          });
        }
      },

      FunctionDeclaration: (node) => {
        checkFunctionName(context, node.id, allowPascalCaseFunctions);
        checkFunctionParams(context, node.params);
      },

      TSDeclareFunction: (node) => {
        checkFunctionName(context, node.id, allowPascalCaseFunctions);
        checkFunctionParams(context, node.params);
      },

      FunctionExpression: (node) => {
        checkFunctionParams(context, node.params);
      },

      TSEmptyBodyFunctionExpression: (node) => {
        checkFunctionParams(context, node.params);
      },

      ArrowFunctionExpression: (node) => {
        checkFunctionParams(context, node.params);
      },

      TSMethodSignature: (node) => {
        checkFunctionParams(context, node.params);
      },

      TSCallSignatureDeclaration: (node) => {
        checkFunctionParams(context, node.params);
      },

      TSConstructSignatureDeclaration: (node) => {
        checkFunctionParams(context, node.params);
      },

      TSFunctionType: (node) => {
        checkFunctionParams(context, node.params);
      },

      VariableDeclaration: (node) => {
        const kind: BindingKind = node.kind === "const" ? "const" : "variable";
        for (const declarator of node.declarations) {
          checkBindingPattern(context, declarator.id, kind);
        }
      },

      MethodDefinition: (node) => {
        checkMethodKey(context, node);
      },

      TSAbstractMethodDefinition: (node) => {
        checkMethodKey(context, node);
      },

      PropertyDefinition: (node) => {
        checkPropertyKey(context, node);
      },

      TSAbstractPropertyDefinition: (node) => {
        checkPropertyKey(context, node);
      },

      AccessorProperty: (node) => {
        checkPropertyKey(context, node);
      },
    };
  },
};

type ExportedUnitKind =
  | "function"
  | "class"
  | "interface"
  | "type"
  | "const"
  | "const-function"
  | "variable"
  | "default"
  | "specifier";

interface ExportedUnit {
  readonly name: string;
  readonly kind: ExportedUnitKind;
  readonly node: AstNode;
}

const BANNED_CATCH_ALL_STEMS = new Set<string>([
  "types",
  "utils",
  "helpers",
  "constants",
  "common",
  "shared",
  "misc",
  "components",
  "hooks",
]);

function normalizePath(filename: string): string {
  return filename.replaceAll("\\", "/");
}

function getBaseName(filename: string): string {
  const normalized = normalizePath(filename);
  const slashIndex = normalized.lastIndexOf("/");
  return slashIndex === -1 ? normalized : normalized.slice(slashIndex + 1);
}

function getParentFolderName(filename: string): string {
  const normalized = normalizePath(filename);
  const lastSlash = normalized.lastIndexOf("/");
  if (lastSlash <= 0) {
    return "";
  }
  const withoutFile = normalized.slice(0, lastSlash);
  const prevSlash = withoutFile.lastIndexOf("/");
  return prevSlash === -1 ? withoutFile : withoutFile.slice(prevSlash + 1);
}

function stripFileExtensionAndPlatform(baseName: string): string {
  const withoutExt = baseName.replace(/\.(?:tsx|ts|mts|cts|jsx|js|mjs|cjs)$/i, "");
  return withoutExt.replace(/\.(?:web|native)$/i, "");
}

function toKebabCase(name: string): string {
  return name
    .replaceAll("_", "-")
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

function isBarrelOrExemptFile(filename: string | undefined): boolean {
  if (filename === undefined) {
    return true;
  }
  const normalized = normalizePath(filename);
  const baseName = getBaseName(normalized);
  if (
    baseName === "index.ts" ||
    baseName === "index.tsx" ||
    baseName === "index.web.ts" ||
    baseName === "index.native.ts" ||
    baseName === "index.web.tsx" ||
    baseName === "index.native.tsx"
  ) {
    return true;
  }
  if (/\/domains\/[^/]+\.ts$/.test(normalized)) {
    return true;
  }
  if (/\.d\.(?:ts|mts|cts)$/.test(baseName)) {
    return true;
  }
  if (/\.config\.(?:ts|mts|cts|js|mjs|cjs)$/.test(baseName)) {
    return true;
  }
  if (/\.(?:test|spec)\.(?:ts|tsx|mts|cts|js|jsx)$/.test(baseName)) {
    return true;
  }
  if (normalized.includes("/bin/")) {
    return true;
  }
  return false;
}

function isExportNamedDeclarationNode(node: AstNode): node is ExportNamedDeclarationNode {
  return node.type === "ExportNamedDeclaration";
}

function isExportDefaultDeclarationNode(node: AstNode): node is ExportDefaultDeclarationNode {
  return node.type === "ExportDefaultDeclaration";
}

function isVariableDeclarationNode(node: AstNode): node is VariableDeclarationNode {
  return node.type === "VariableDeclaration";
}

function isNamedDeclarationNode(node: AstNode): node is NamedDeclarationNode {
  return (
    node.type === "FunctionDeclaration" ||
    node.type === "ClassDeclaration" ||
    node.type === "TSInterfaceDeclaration" ||
    node.type === "TSTypeAliasDeclaration"
  );
}

function isFunctionExpressionInit(node: AstNode | null | undefined): boolean {
  if (node === null || node === undefined) {
    return false;
  }
  return node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";
}

function collectExportedUnits(program: ProgramNode): readonly ExportedUnit[] {
  const units: ExportedUnit[] = [];

  for (const statement of program.body) {
    if (isExportDefaultDeclarationNode(statement)) {
      units.push({ name: "default", kind: "default", node: statement });
      continue;
    }

    if (!isExportNamedDeclarationNode(statement)) {
      continue;
    }

    if (statement.source !== null && statement.source !== undefined) {
      continue;
    }

    const declaration = statement.declaration;
    if (declaration !== null && declaration !== undefined) {
      if (isNamedDeclarationNode(declaration) && declaration.id !== null) {
        let kind: ExportedUnitKind = "function";
        if (declaration.type === "ClassDeclaration") {
          kind = "class";
        } else if (declaration.type === "TSInterfaceDeclaration") {
          kind = "interface";
        } else if (declaration.type === "TSTypeAliasDeclaration") {
          kind = "type";
        }
        units.push({ name: declaration.id.name, kind, node: declaration });
        continue;
      }

      if (isVariableDeclarationNode(declaration)) {
        for (const declarator of declaration.declarations) {
          if (isIdentifierNode(declarator.id)) {
            let kind: ExportedUnitKind = "variable";
            if (declaration.kind === "const") {
              kind = isFunctionExpressionInit(declarator.init) ? "const-function" : "const";
            }
            units.push({ name: declarator.id.name, kind, node: declarator });
          }
        }
        continue;
      }
    }

    if (statement.specifiers !== undefined) {
      for (const specifier of statement.specifiers) {
        const exportedName = isIdentifierNode(specifier.exported)
          ? specifier.exported.name
          : "unknown";
        units.push({ name: exportedName, kind: "specifier", node: specifier });
      }
    }
  }

  return units;
}

const singleExportedUnitRule: RuleDefinition = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Enforce a single exported unit (component, class, interface, type, hook, constant, or function scope) per non-barrel file.",
    },
    schema: [],
  },
  create: (context) => ({
    Program: (program) => {
      if (isBarrelOrExemptFile(context.filename)) {
        return;
      }
      const units = collectExportedUnits(program);
      if (units.length > 1) {
        const extraUnit = units[1];
        if (extraUnit !== undefined) {
          context.report({
            node: extraUnit.node,
            message: `File exports ${units.length} units (${units.map((u) => u.name).join(", ")}). Scope each non-barrel file to a single exported unit.`,
          });
        }
      }
    },
  }),
};

const fileMatchesExportRule: RuleDefinition = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require non-barrel file basenames (kebab-case) to match their single primary exported symbol name.",
    },
    schema: [],
  },
  create: (context) => ({
    Program: (program) => {
      if (isBarrelOrExemptFile(context.filename) || context.filename === undefined) {
        return;
      }
      const units = collectExportedUnits(program);
      if (units.length !== 1) {
        return;
      }
      const primary = units[0];
      if (primary === undefined || primary.kind === "default") {
        return;
      }
      const actualStem = stripFileExtensionAndPlatform(getBaseName(context.filename));
      const expectedStem = toKebabCase(primary.name);
      if (actualStem !== expectedStem) {
        context.report({
          node: primary.node,
          message: `Filename "${getBaseName(context.filename)}" must match its primary export "${primary.name}" (expected stem "${expectedStem}").`,
        });
      }
    },
  }),
};

const folderRoleCohesionRule: RuleDefinition = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Ban catch-all filenames and enforce homogeneous symbol roles inside canonical folders.",
    },
    schema: [],
  },
  create: (context) => ({
    Program: (program) => {
      if (context.filename === undefined) {
        return;
      }
      const normalized = normalizePath(context.filename);
      const baseName = getBaseName(normalized);
      const parentFolder = getParentFolderName(normalized);

      if (parentFolder === "tests") {
        if (
          !/\.(?:test|spec)\.(?:ts|tsx|mts|cts)$/.test(baseName) &&
          baseName !== "tsconfig.json"
        ) {
          context.report({
            node: program,
            message: `File "${baseName}" inside "tests/" must use a ".test.ts(x)" or ".spec.ts(x)" suffix.`,
          });
        }
        return;
      }

      if (isBarrelOrExemptFile(context.filename)) {
        return;
      }

      const stem = stripFileExtensionAndPlatform(baseName);
      if (BANNED_CATCH_ALL_STEMS.has(stem)) {
        context.report({
          node: program,
          message: `Catch-all filename "${baseName}" is disallowed. Place each unit in its own role-scoped file.`,
        });
        return;
      }

      const units = collectExportedUnits(program);
      if (units.length !== 1) {
        return;
      }
      const primary = units[0];
      if (primary === undefined) {
        return;
      }

      switch (parentFolder) {
        case "components": {
          const isComponentExport =
            (primary.kind === "function" || primary.kind === "const-function") &&
            PASCAL_CASE.test(primary.name) &&
            isJsxFile(context.filename);
          if (!isComponentExport) {
            context.report({
              node: primary.node,
              message: `Files inside "components/" must be .tsx files exporting a PascalCase React component (got "${primary.name}").`,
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
        case "constants": {
          if (primary.kind !== "const") {
            context.report({
              node: primary.node,
              message: `Files inside "constants/" must export a non-function const value (got "${primary.name}").`,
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
        case "classes": {
          if (primary.kind !== "class") {
            context.report({
              node: primary.node,
              message: `Files inside "classes/" must export a class declaration (got "${primary.name}").`,
            });
          }
          break;
        }
        case "styles":
        case "utils":
        case "machines":
        case "commands": {
          if (primary.kind !== "function" && primary.kind !== "const-function") {
            context.report({
              node: primary.node,
              message: `Files inside "${parentFolder}/" must export a function (got "${primary.name}").`,
            });
          }
          break;
        }
        default: {
          break;
        }
      }
    },
  }),
};

export const volouxPlugin: VolouxPlugin = {
  meta: { name: "voloux", version: "0.0.0" },
  rules: {
    "no-enum": noEnumRule,
    "naming-convention": namingConventionRule,
    "single-exported-unit": singleExportedUnitRule,
    "file-matches-export": fileMatchesExportRule,
    "folder-role-cohesion": folderRoleCohesionRule,
  },
};

export default volouxPlugin;
