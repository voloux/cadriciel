import type { AstNode } from "./ast_node.js";

export interface IdentifierNode extends AstNode {
  readonly type: "Identifier";
  readonly name: string;
}
