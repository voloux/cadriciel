import type { AstNode } from "./ast_node.js";

export interface PrivateIdentifierNode extends AstNode {
  readonly type: "PrivateIdentifier";
  readonly name: string;
}
