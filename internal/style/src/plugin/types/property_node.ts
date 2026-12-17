import type { AstNode } from "./ast_node.js";

export interface PropertyNode extends AstNode {
  readonly type: "Property";
  readonly shorthand: boolean;
  readonly value: AstNode;
}
