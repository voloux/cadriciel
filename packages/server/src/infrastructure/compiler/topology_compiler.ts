import { createHash } from "node:crypto";

import type { ResourceAction } from "../types/resource_action.js";
import type { ResourceDefinition } from "../types/resource_definition.js";
import type { ResourceGrant } from "../types/resource_grant.js";
import type { ResourceKind } from "../types/resource_kind.js";
import type { TopologyManifest } from "../types/topology_manifest.js";

export class TopologyCompiler {
  static extract(input: {
    readonly serviceName: string;
    readonly resources: readonly ResourceDefinition[];
    readonly grants: ReadonlyArray<{ readonly principal: string; readonly grant: ResourceGrant }>;
  }): TopologyManifest {
    if (input.serviceName.trim().length === 0) {
      throw new TypeError("Topology serviceName must be a non-empty string.");
    }

    const declaredResources = new Map<string, ResourceKind>();
    for (const res of input.resources) {
      if (declaredResources.has(res.name)) {
        throw new Error(
          `Duplicate resource name "${res.name}" in topology for service "${input.serviceName}".`,
        );
      }
      declaredResources.set(res.name, res.kind);
    }

    const sortedResources = input.resources
      .toSorted((left, right) => TopologyCompiler.#compareCodeUnit(left.name, right.name))
      .map((res) => ({
        name: res.name,
        kind: res.kind,
        config: res.config,
        ...(res.schemaIr === undefined ? {} : { schemaIr: res.schemaIr }),
      }));

    const policyMap = new Map<
      string,
      {
        readonly principal: string;
        readonly resourceName: string;
        readonly resourceKind: ResourceKind;
        readonly actions: Set<ResourceAction>;
      }
    >();

    for (const edge of input.grants) {
      if (edge.principal.trim().length === 0) {
        throw new Error(
          `Grant principal must be a non-empty string in topology for service "${input.serviceName}".`,
        );
      }
      const declaredKind = declaredResources.get(edge.grant.resourceName);
      if (declaredKind === undefined) {
        throw new Error(
          `Dangling grant for principal "${edge.principal}": resource "${edge.grant.resourceName}" is not declared in topology for service "${input.serviceName}".`,
        );
      }
      if (declaredKind !== edge.grant.resourceKind) {
        throw new Error(
          `Grant kind mismatch for principal "${edge.principal}" on resource "${edge.grant.resourceName}": declared "${declaredKind}", granted "${edge.grant.resourceKind}".`,
        );
      }
      if (edge.grant.actions.length === 0) {
        throw new Error(
          `Grant for principal "${edge.principal}" on resource "${edge.grant.resourceName}" must include at least one action.`,
        );
      }

      const key = `${edge.principal}::${edge.grant.resourceKind}::${edge.grant.resourceName}`;
      let entry = policyMap.get(key);
      if (entry === undefined) {
        entry = {
          principal: edge.principal,
          resourceName: edge.grant.resourceName,
          resourceKind: edge.grant.resourceKind,
          actions: new Set(),
        };
        policyMap.set(key, entry);
      }
      for (const action of edge.grant.actions) {
        entry.actions.add(action);
      }
    }

    const iamPolicies = [...policyMap.values()]
      .toSorted((left, right) => {
        const byPrincipal = TopologyCompiler.#compareCodeUnit(left.principal, right.principal);
        if (byPrincipal !== 0) {
          return byPrincipal;
        }
        const byKind = TopologyCompiler.#compareCodeUnit(left.resourceKind, right.resourceKind);
        if (byKind !== 0) {
          return byKind;
        }
        return TopologyCompiler.#compareCodeUnit(left.resourceName, right.resourceName);
      })
      .map((entry) => ({
        principal: entry.principal,
        resourceName: entry.resourceName,
        resourceKind: entry.resourceKind,
        actions: [...entry.actions].toSorted((left, right) =>
          TopologyCompiler.#compareCodeUnit(left, right),
        ),
      }));

    const core = {
      manifestVersion: "1.0.0" as const,
      serviceName: input.serviceName,
      resources: sortedResources,
      iamPolicies,
    };
    const canonicalPayload = TopologyCompiler.#canonicalJson(core);
    const digestSha256 = createHash("sha256").update(canonicalPayload).digest("hex");
    return TopologyCompiler.#deepFreeze({ ...core, digestSha256 });
  }

  static #compareCodeUnit(left: string, right: string): number {
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  }

  static #canonicalJson(value: unknown): string {
    if (value === null || typeof value !== "object") {
      return value === undefined ? "null" : JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      const items = value.map((item) =>
        item === undefined ? "null" : TopologyCompiler.#canonicalJson(item),
      );
      return `[${items.join(",")}]`;
    }
    const entries = Object.entries(value)
      .filter(([, nested]) => nested !== undefined)
      .toSorted(([leftKey], [rightKey]) => TopologyCompiler.#compareCodeUnit(leftKey, rightKey));
    const pairs = entries.map(
      ([key, nested]) => `${JSON.stringify(key)}:${TopologyCompiler.#canonicalJson(nested)}`,
    );
    return `{${pairs.join(",")}}`;
  }

  static #deepFreeze<TValue>(value: TValue, seen = new WeakSet<object>()): TValue {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (seen.has(value)) {
      return value;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        TopologyCompiler.#deepFreeze(item, seen);
      }
      return Object.freeze(value);
    }
    for (const nested of Object.values(value)) {
      TopologyCompiler.#deepFreeze(nested, seen);
    }
    return Object.freeze(value);
  }
}
