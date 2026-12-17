import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineCryptoKey(
  name: string,
  config: {
    readonly suite: "ML-KEM-768" | "ML-DSA-65" | "SLH-DSA-SHA2-128s";
    readonly rotationDays: number;
    readonly hsmBacked?: boolean;
  },
): ResourceDefinition<"cryptoKey", typeof config> {
  if (!Number.isFinite(config.rotationDays) || config.rotationDays <= 0) {
    throw new RangeError(
      `CryptoKey "${name}" rotationDays must be a finite number greater than 0.`,
    );
  }
  return createResourceDefinition("cryptoKey", name, config);
}
