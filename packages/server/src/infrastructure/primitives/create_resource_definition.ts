import { SchemaNodeEngine } from "../../schema-engine/index.js";

import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ResourceAction } from "../types/resource_action.js";
import type { ResourceDefinition } from "../types/resource_definition.js";
import type { ResourceGrant } from "../types/resource_grant.js";
import type { ResourceKind } from "../types/resource_kind.js";

export function createResourceDefinition<
  const TKind extends ResourceKind,
  TConfig extends Readonly<Record<string, unknown>>,
>(
  kind: TKind,
  name: string,
  config: TConfig,
  schemaNode?: AnySchemaNode,
): ResourceDefinition<TKind, TConfig> {
  const schemaIr =
    schemaNode === undefined
      ? undefined
      : SchemaNodeEngine.toIr(schemaNode, { stripServerOnlyMetadata: false });
  return Object.freeze({
    kind,
    name,
    config: Object.freeze({ ...config }),
    ...(schemaIr === undefined ? {} : { schemaIr }),
    grant: (...actions: readonly ResourceAction[]): ResourceGrant => {
      if (actions.length === 0) {
        throw new TypeError(`Resource "${name}" grant must specify at least one explicit action.`);
      }
      return Object.freeze({
        resourceName: name,
        resourceKind: kind,
        actions: Object.freeze([...new Set(actions)]),
      });
    },
  });
}
