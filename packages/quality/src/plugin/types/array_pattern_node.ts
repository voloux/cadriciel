import type { AstNode } from "./ast_node.js";

export interface ArrayPatternNode extends AstNode {
  readonly type: "ArrayPattern";
  readonly elements: ReadonlyArray<AstNode | null>;
}
