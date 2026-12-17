import type { AstNode } from "../types/ast_node.js";
import type { DeclaredUnit } from "../types/declared_unit.js";
import type { DeclaredUnitKind } from "../types/declared_unit_kind.js";
import type { ExportDefaultDeclarationNode } from "../types/export_default_declaration_node.js";
import type { ExportNamedDeclarationNode } from "../types/export_named_declaration_node.js";
import type { IdentifierNode } from "../types/identifier_node.js";
import type { ImportDeclarationNode } from "../types/import_declaration_node.js";
import type { ImportReference } from "../types/import_reference.js";
import type { NamedDeclarationNode } from "../types/named_declaration_node.js";
import type { ProgramNode } from "../types/program_node.js";
import type { VariableDeclarationNode } from "../types/variable_declaration_node.js";

export class AstUnitModel {
  static readonly PASCAL_CASE = /^[A-Z][a-zA-Z0-9]*$/;
  static readonly CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;
  static readonly OPTIONAL_UNDERSCORE_CAMEL_CASE = /^_?[a-z][a-zA-Z0-9]*$/;
  static readonly UPPER_SNAKE_CASE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
  static readonly SNAKE_CASE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
  static readonly KEBAB_CASE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  static readonly HUNGARIAN_INTERFACE_PREFIX = /^I[A-Z][a-z]/;

  readonly filename: string | undefined;
  readonly normalizedPath: string;
  readonly baseName: string;
  readonly parentPath: string;
  readonly parentFolder: string;
  readonly stem: string;

  constructor(filename: string | undefined) {
    this.filename = filename;
    this.normalizedPath = filename === undefined ? "" : filename.replaceAll("\\", "/");
    this.baseName = AstUnitModel.extractBaseName(this.normalizedPath);
    this.parentPath = AstUnitModel.extractParentPath(this.normalizedPath);
    this.parentFolder = AstUnitModel.extractParentFolder(this.normalizedPath);
    this.stem = AstUnitModel.stripFileExtensionAndPlatform(this.baseName);
  }

  static extractBaseName(normalized: string): string {
    const slashIndex = normalized.lastIndexOf("/");
    return slashIndex === -1 ? normalized : normalized.slice(slashIndex + 1);
  }

  static extractParentPath(normalized: string): string {
    const lastSlash = normalized.lastIndexOf("/");
    return lastSlash <= 0 ? "" : normalized.slice(0, lastSlash);
  }

  static extractParentFolder(normalized: string): string {
    const lastSlash = normalized.lastIndexOf("/");
    if (lastSlash <= 0) {
      return "";
    }
    const withoutFile = normalized.slice(0, lastSlash);
    const prevSlash = withoutFile.lastIndexOf("/");
    return prevSlash === -1 ? withoutFile : withoutFile.slice(prevSlash + 1);
  }

  static stripFileExtensionAndPlatform(baseName: string): string {
    const withoutExt = baseName.replace(/\.(?:tsx|ts|mts|cts|jsx|js|mjs|cjs)$/i, "");
    return withoutExt.replace(/\.(?:web|native|electron)$/i, "");
  }

  static toSnakeCase(name: string): string {
    return name
      .replaceAll("-", "_")
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
      .toLowerCase();
  }

  isJsxFile(): boolean {
    const lower = this.normalizedPath.toLowerCase();
    return lower.endsWith(".tsx") || lower.endsWith(".jsx");
  }

  isStoryFile(): boolean {
    return /\.stories\.(?:ts|tsx|mts|cts|js|jsx)$/i.test(this.baseName);
  }

  isTestFile(): boolean {
    return /\.(?:test|spec)\.(?:ts|tsx|mts|cts|js|jsx)$/i.test(this.baseName);
  }

  isNextAppRouteFile(): boolean {
    return /\/src\/app\/(?:.+\/)?(?:layout|page|loading|error|not-found|template|default)\.tsx$/.test(
      this.normalizedPath,
    );
  }

  isInsideContainer(containerPath: string): boolean {
    const normalizedContainer = containerPath.replaceAll("\\", "/").replaceAll(/^\/+|\/+$/g, "");
    if (normalizedContainer.length === 0 || this.parentPath.length === 0) {
      return false;
    }
    return (
      this.parentPath === normalizedContainer || this.parentPath.endsWith(`/${normalizedContainer}`)
    );
  }

  isBarrelOrExemptFile(): boolean {
    if (this.filename === undefined) {
      return true;
    }
    if (
      this.baseName === "index.ts" ||
      this.baseName === "index.tsx" ||
      this.baseName === "index.web.ts" ||
      this.baseName === "index.native.ts" ||
      this.baseName === "index.electron.ts" ||
      this.baseName === "index.web.tsx" ||
      this.baseName === "index.native.tsx" ||
      this.baseName === "index.electron.tsx"
    ) {
      return true;
    }
    if (/\.d\.(?:ts|mts|cts)$/.test(this.baseName)) {
      return true;
    }
    if (/\.config\.(?:ts|mts|cts|js|mjs|cjs)$/.test(this.baseName)) {
      return true;
    }
    if (this.isTestFile() || this.isStoryFile()) {
      return true;
    }
    if (this.normalizedPath.includes("/bin/") || this.normalizedPath.includes("/.storybook/")) {
      return true;
    }
    if (this.isNextAppRouteFile()) {
      return true;
    }
    return false;
  }

  isFileNamingExempt(): boolean {
    if (this.filename === undefined) {
      return true;
    }
    if (
      this.baseName === "index.ts" ||
      this.baseName === "index.tsx" ||
      this.baseName === "index.web.ts" ||
      this.baseName === "index.native.ts" ||
      this.baseName === "index.electron.ts" ||
      this.baseName === "index.web.tsx" ||
      this.baseName === "index.native.tsx" ||
      this.baseName === "index.electron.tsx"
    ) {
      return true;
    }
    if (/\.d\.(?:ts|mts|cts)$/.test(this.baseName)) {
      return true;
    }
    if (/\.config\.(?:ts|mts|cts|js|mjs|cjs)$/.test(this.baseName)) {
      return true;
    }
    if (this.normalizedPath.includes("/bin/") || this.normalizedPath.includes("/.storybook/")) {
      return true;
    }
    if (this.isNextAppRouteFile()) {
      return true;
    }
    return false;
  }

  getSrcDirectorySegments(): readonly string[] {
    const marker = "/src/";
    const idx = this.normalizedPath.lastIndexOf(marker);
    if (idx === -1) {
      return [];
    }
    const afterSrc = this.normalizedPath.slice(idx + marker.length);
    const parts = afterSrc.split("/");
    parts.pop();
    return parts.filter((segment) => segment.length > 0 && !segment.startsWith("["));
  }

  collectAllDeclarations(program: ProgramNode): readonly DeclaredUnit[] {
    const units: DeclaredUnit[] = [];
    for (const statement of program.body) {
      this.#collectStatementDeclarations(statement, false, units);
    }
    return units;
  }

  collectExportedUnits(program: ProgramNode): readonly DeclaredUnit[] {
    const units: DeclaredUnit[] = [];
    for (const statement of program.body) {
      if (this.#isExportDefaultDeclarationNode(statement)) {
        units.push({ name: "default", kind: "default", exported: true, node: statement });
        continue;
      }
      if (!this.#isExportNamedDeclarationNode(statement)) {
        continue;
      }
      if (statement.source !== null && statement.source !== undefined) {
        continue;
      }
      if (statement.declaration !== null && statement.declaration !== undefined) {
        this.#collectStatementDeclarations(statement.declaration, true, units);
        continue;
      }
      if (statement.specifiers !== undefined) {
        for (const specifier of statement.specifiers) {
          const exportedName = this.#isIdentifierNode(specifier.exported)
            ? specifier.exported.name
            : "unknown";
          units.push({ name: exportedName, kind: "specifier", exported: true, node: specifier });
        }
      }
    }
    return units;
  }

  collectImports(program: ProgramNode): readonly ImportReference[] {
    const imports: ImportReference[] = [];
    for (const statement of program.body) {
      if (!this.#isImportDeclarationNode(statement)) {
        continue;
      }
      if (typeof statement.source.value !== "string") {
        continue;
      }
      const specifiers = statement.specifiers ?? [];
      const allSpecifiersType =
        specifiers.length > 0 && specifiers.every((spec) => spec.importKind === "type");
      const isTypeOnly = statement.importKind === "type" || allSpecifiersType;
      imports.push({ source: statement.source.value, isTypeOnly, node: statement });
    }
    return imports;
  }

  #collectStatementDeclarations(
    statement: AstNode,
    exported: boolean,
    units: DeclaredUnit[],
  ): void {
    if (this.#isExportNamedDeclarationNode(statement)) {
      if (statement.source !== null && statement.source !== undefined) {
        return;
      }
      if (statement.declaration !== null && statement.declaration !== undefined) {
        this.#collectStatementDeclarations(statement.declaration, true, units);
      }
      return;
    }

    if (this.#isExportDefaultDeclarationNode(statement)) {
      if (!this.#isIdentifierNode(statement.declaration)) {
        units.push({ name: "default", kind: "default", exported: true, node: statement });
      }
      return;
    }

    if (this.#isNamedDeclarationNode(statement) && statement.id !== null) {
      let kind: DeclaredUnitKind = "function";
      if (statement.type === "ClassDeclaration") {
        kind = "class";
      } else if (statement.type === "TSInterfaceDeclaration") {
        kind = "interface";
      } else if (statement.type === "TSTypeAliasDeclaration") {
        kind = "type";
      } else if (statement.type === "TSEnumDeclaration") {
        kind = "enum";
      }
      units.push({ name: statement.id.name, kind, exported, node: statement });
      return;
    }

    if (this.#isVariableDeclarationNode(statement)) {
      for (const declarator of statement.declarations) {
        if (this.#isIdentifierNode(declarator.id)) {
          let kind: DeclaredUnitKind = "variable";
          if (statement.kind === "const") {
            kind = this.#isFunctionExpressionInit(declarator.init) ? "const-function" : "const";
          }
          units.push({ name: declarator.id.name, kind, exported, node: declarator });
        }
      }
    }
  }

  #isIdentifierNode(node: AstNode): node is IdentifierNode {
    return node.type === "Identifier";
  }

  #isExportNamedDeclarationNode(node: AstNode): node is ExportNamedDeclarationNode {
    return node.type === "ExportNamedDeclaration";
  }

  #isExportDefaultDeclarationNode(node: AstNode): node is ExportDefaultDeclarationNode {
    return node.type === "ExportDefaultDeclaration";
  }

  #isImportDeclarationNode(node: AstNode): node is ImportDeclarationNode {
    return node.type === "ImportDeclaration";
  }

  #isVariableDeclarationNode(node: AstNode): node is VariableDeclarationNode {
    return node.type === "VariableDeclaration";
  }

  #isNamedDeclarationNode(node: AstNode): node is NamedDeclarationNode {
    return (
      node.type === "FunctionDeclaration" ||
      node.type === "ClassDeclaration" ||
      node.type === "TSInterfaceDeclaration" ||
      node.type === "TSTypeAliasDeclaration" ||
      node.type === "TSEnumDeclaration"
    );
  }

  #isFunctionExpressionInit(node: AstNode | null | undefined): boolean {
    if (node === null || node === undefined) {
      return false;
    }
    return node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";
  }
}
