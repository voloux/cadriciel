import type { AstNode } from "./ast_node.js";
import type { ExportSpecifierNode } from "./export_specifier_node.js";

export interface ExportNamedDeclarationNode extends AstNode {
  readonly type: "ExportNamedDeclaration";
  readonly declaration?: AstNode | null;
  readonly specifiers?: readonly ExportSpecifierNode[];
  readonly source?: AstNode | null;
}
