import type { ResourceAction } from "./resource_action.js";
import type { ResourceKind } from "./resource_kind.js";

export interface ResourceGrant {
  readonly resourceName: string;
  readonly resourceKind: ResourceKind;
  readonly actions: readonly ResourceAction[];
}
