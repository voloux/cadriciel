import type { AstNode } from "./ast_node.js";

export interface RestElementNode extends AstNode {
  readonly type: "RestElement";
  readonly argument: AstNode;
}
