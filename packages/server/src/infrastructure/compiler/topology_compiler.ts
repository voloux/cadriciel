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
    const sortedResources = input.resources
      .toSorted((left, right) => left.name.localeCompare(right.name))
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
      .toSorted((left, right) =>
        `${left.principal}:${left.resourceName}`.localeCompare(
          `${right.principal}:${right.resourceName}`,
        ),
      )
      .map((entry) => ({
        principal: entry.principal,
        resourceName: entry.resourceName,
        resourceKind: entry.resourceKind,
        actions: [...entry.actions].toSorted(),
      }));

    const core = {
      manifestVersion: "1.0.0" as const,
      serviceName: input.serviceName,
      resources: sortedResources,
      iamPolicies,
    };
    const digestSha256 = createHash("sha256").update(JSON.stringify(core)).digest("hex");
    return Object.freeze({ ...core, digestSha256 });
  }
}
