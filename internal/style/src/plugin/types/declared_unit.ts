import type { AstNode } from "./ast_node.js";
import type { DeclaredUnitKind } from "./declared_unit_kind.js";

export interface DeclaredUnit {
  readonly name: string;
  readonly kind: DeclaredUnitKind;
  readonly exported: boolean;
  readonly node: AstNode;
}
