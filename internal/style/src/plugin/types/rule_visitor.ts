import type { AstNode } from "./ast_node.js";
import type { ClassMemberNode } from "./class_member_node.js";
import type { FunctionLikeNode } from "./function_like_node.js";
import type { NamedDeclarationNode } from "./named_declaration_node.js";
import type { ProgramNode } from "./program_node.js";
import type { TypeParameterNode } from "./type_parameter_node.js";
import type { VariableDeclarationNode } from "./variable_declaration_node.js";

export interface RuleVisitor {
  readonly Program?: (node: ProgramNode) => void;
  readonly TSEnumDeclaration?: (node: AstNode) => void;
  readonly TSInterfaceDeclaration?: (node: NamedDeclarationNode) => void;
  readonly TSTypeAliasDeclaration?: (node: NamedDeclarationNode) => void;
  readonly ClassDeclaration?: (node: NamedDeclarationNode) => void;
  readonly ClassExpression?: (node: NamedDeclarationNode) => void;
  readonly TSTypeParameter?: (node: TypeParameterNode) => void;
  readonly FunctionDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSDeclareFunction?: (node: FunctionLikeNode) => void;
  readonly FunctionExpression?: (node: FunctionLikeNode) => void;
  readonly TSEmptyBodyFunctionExpression?: (node: FunctionLikeNode) => void;
  readonly ArrowFunctionExpression?: (node: FunctionLikeNode) => void;
  readonly TSMethodSignature?: (node: FunctionLikeNode) => void;
  readonly TSCallSignatureDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSConstructSignatureDeclaration?: (node: FunctionLikeNode) => void;
  readonly TSFunctionType?: (node: FunctionLikeNode) => void;
  readonly VariableDeclaration?: (node: VariableDeclarationNode) => void;
  readonly MethodDefinition?: (node: ClassMemberNode) => void;
  readonly TSAbstractMethodDefinition?: (node: ClassMemberNode) => void;
  readonly PropertyDefinition?: (node: ClassMemberNode) => void;
  readonly TSAbstractPropertyDefinition?: (node: ClassMemberNode) => void;
  readonly AccessorProperty?: (node: ClassMemberNode) => void;
}
