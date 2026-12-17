import type { AstNode } from "./ast_node.js";

export interface ObjectPatternNode extends AstNode {
  readonly type: "ObjectPattern";
  readonly properties: readonly AstNode[];
}
