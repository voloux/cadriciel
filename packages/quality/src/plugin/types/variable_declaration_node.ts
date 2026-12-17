import type { AstNode } from "./ast_node.js";
import type { VariableDeclaratorNode } from "./variable_declarator_node.js";

export interface VariableDeclarationNode extends AstNode {
  readonly kind: "const" | "let" | "var" | "using" | "await using";
  readonly declarations: readonly VariableDeclaratorNode[];
}
