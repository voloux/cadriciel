import type { SchemaIrNode } from "../../schema-engine/index.js";
import type { ResourceAction } from "./resource_action.js";
import type { ResourceGrant } from "./resource_grant.js";
import type { ResourceKind } from "./resource_kind.js";

export interface ResourceDefinition<
  TKind extends ResourceKind = ResourceKind,
  TConfig extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly kind: TKind;
  readonly name: string;
  readonly config: TConfig;
  readonly schemaIr?: SchemaIrNode;
  readonly grant: (...actions: readonly ResourceAction[]) => ResourceGrant;
}
