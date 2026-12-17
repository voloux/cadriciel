import type { AstNode } from "./ast_node.js";

export interface VariableDeclaratorNode extends AstNode {
  readonly id: AstNode;
  readonly init?: AstNode | null;
}
