import type { ResourceAction } from "./resource_action.js";
import type { ResourceKind } from "./resource_kind.js";

export interface TopologyManifest {
  readonly manifestVersion: "1.0.0";
  readonly serviceName: string;
  readonly resources: ReadonlyArray<{
    readonly name: string;
    readonly kind: ResourceKind;
    readonly config: Readonly<Record<string, unknown>>;
    readonly schemaIr?: unknown;
  }>;
  readonly iamPolicies: ReadonlyArray<{
    readonly principal: string;
    readonly resourceName: string;
    readonly resourceKind: ResourceKind;
    readonly actions: readonly ResourceAction[];
  }>;
  readonly digestSha256: string;
}
