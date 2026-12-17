import type { AstNode } from "./ast_node.js";

export interface ProgramNode extends AstNode {
  readonly type: "Program";
  readonly body: readonly AstNode[];
}
