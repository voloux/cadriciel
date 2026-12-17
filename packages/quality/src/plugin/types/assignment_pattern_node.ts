import type { AstNode } from "./ast_node.js";

export interface AssignmentPatternNode extends AstNode {
  readonly type: "AssignmentPattern";
  readonly left: AstNode;
}
