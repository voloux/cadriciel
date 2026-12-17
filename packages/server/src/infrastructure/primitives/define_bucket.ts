import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineBucket(
  name: string,
  config: {
    readonly versioning?: boolean;
    readonly encryption?: { readonly profile: string };
    readonly lifecycle?: { readonly deleteAfterDays: number };
    readonly maxObjectBytes?: number;
  },
): ResourceDefinition<"bucket", typeof config> {
  if (
    config.maxObjectBytes !== undefined &&
    (!Number.isFinite(config.maxObjectBytes) || config.maxObjectBytes <= 0)
  ) {
    throw new RangeError(`Bucket "${name}" maxObjectBytes must be a finite number greater than 0.`);
  }
  if (
    config.lifecycle !== undefined &&
    (!Number.isFinite(config.lifecycle.deleteAfterDays) || config.lifecycle.deleteAfterDays <= 0)
  ) {
    throw new RangeError(
      `Bucket "${name}" lifecycle.deleteAfterDays must be a finite number greater than 0.`,
    );
  }
  return createResourceDefinition("bucket", name, config);
}
