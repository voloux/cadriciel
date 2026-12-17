import type { AstNode } from "./ast_node.js";

export interface ClassMemberNode extends AstNode {
  readonly computed: boolean;
  readonly key: AstNode;
  readonly static?: boolean;
  readonly readonly?: boolean;
}
