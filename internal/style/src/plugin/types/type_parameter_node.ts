import type { AstNode } from "./ast_node.js";
import type { IdentifierNode } from "./identifier_node.js";

export interface TypeParameterNode extends AstNode {
  readonly name: string | IdentifierNode;
}
