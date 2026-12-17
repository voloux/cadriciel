import type { AstNode } from "./ast_node.js";

export interface RuleReportDescriptor {
  readonly node: AstNode;
  readonly message: string;
}
