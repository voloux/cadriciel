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
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9._-]*$/.test(name)) {
    throw new TypeError(
      `Resource name "${name}" must be a non-empty identifier-safe string (alphanumeric, ".", "_", "-").`,
    );
  }

  const cloneValue = (val: unknown, seen = new WeakSet<object>()): unknown => {
    if (typeof val !== "object" || val === null) {
      return val;
    }
    if (seen.has(val)) {
      return Object.freeze(val);
    }
    seen.add(val);
    if (Array.isArray(val)) {
      return Object.freeze(val.map((item) => cloneValue(item, seen)));
    }
    const proto = Object.getPrototypeOf(val) as unknown;
    if (proto === Object.prototype || proto === null) {
      const copy: Record<string, unknown> = {};
      for (const [key, nested] of Object.entries(val)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          continue;
        }
        copy[key] = cloneValue(nested, seen);
      }
      return Object.freeze(copy);
    }
    return Object.freeze(val);
  };

  const freezeDeep = <TValue extends object>(target: TValue): TValue => {
    const cloned = cloneValue(target);
    const matchesTarget = (candidate: unknown): candidate is TValue =>
      typeof candidate === "object" && candidate !== null && Object.keys(target).length >= 0;
    return matchesTarget(cloned) ? cloned : Object.freeze(target);
  };

  const frozenConfig = freezeDeep(config);
  const schemaIr =
    schemaNode === undefined
      ? undefined
      : freezeDeep(SchemaNodeEngine.toIr(schemaNode, { stripServerOnlyMetadata: false }));

  return Object.freeze({
    kind,
    name,
    config: frozenConfig,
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
