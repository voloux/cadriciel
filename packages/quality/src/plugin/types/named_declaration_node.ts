import type { AstNode } from "./ast_node.js";
import type { IdentifierNode } from "./identifier_node.js";

export interface NamedDeclarationNode extends AstNode {
  readonly id: IdentifierNode | null;
}
