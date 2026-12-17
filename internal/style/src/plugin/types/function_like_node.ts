import type { AstNode } from "./ast_node.js";
import type { IdentifierNode } from "./identifier_node.js";

export interface FunctionLikeNode extends AstNode {
  readonly id?: IdentifierNode | null;
  readonly params: readonly AstNode[];
}
