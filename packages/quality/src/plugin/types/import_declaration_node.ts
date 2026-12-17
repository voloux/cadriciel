import type { AstNode } from "./ast_node.js";

export interface ImportDeclarationNode extends AstNode {
  readonly type: "ImportDeclaration";
  readonly importKind?: "type" | "value";
  readonly source: { readonly type: string; readonly value: unknown };
  readonly specifiers?: ReadonlyArray<{ readonly importKind?: "type" | "value" }>;
}
