import type { AstNode } from "./ast_node.js";

export interface ImportReference {
  readonly source: string;
  readonly isTypeOnly: boolean;
  readonly node: AstNode;
}
