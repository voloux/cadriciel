import type { AstNode } from "./ast_node.js";

export interface ExportDefaultDeclarationNode extends AstNode {
  readonly type: "ExportDefaultDeclaration";
  readonly declaration: AstNode;
}
