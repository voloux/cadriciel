import type { AstNode } from "./ast_node.js";
import type { IdentifierNode } from "./identifier_node.js";

export interface ExportSpecifierNode extends AstNode {
  readonly type: "ExportSpecifier";
  readonly exported: IdentifierNode | AstNode;
}
