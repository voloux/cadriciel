import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { TenantIsolationConfig } from "../types/tenant_isolation_config.js";

export class TenantIsolationManager {
  readonly #tenants = new Map<string, TenantIsolationConfig>();

  configureTenant(
    config: TenantIsolationConfig,
  ): Result<TenantIsolationConfig, AgentPlatformError> {
    if (config.tier === "dedicated-data-plane" && config.dedicatedStoreNamespace === undefined) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Dedicated data-plane tenant "${config.tenantId}" requires a dedicatedStoreNamespace.`,
        ),
      );
    }
    if (
      config.tier === "air-gapped-sovereign" &&
      (config.vpcEndpointId === undefined || config.cmekKeyId === undefined)
    ) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Air-gapped sovereign tenant "${config.tenantId}" requires both vpcEndpointId and cmekKeyId.`,
        ),
      );
    }
    this.#tenants.set(config.tenantId, config);
    return ok(config);
  }

  getTenantConfig(tenantId: string): TenantIsolationConfig | undefined {
    return this.#tenants.get(tenantId);
  }

  resolveStoragePartition(tenantId: string): string {
    const cfg = this.#tenants.get(tenantId);
    if (cfg === undefined || cfg.tier === "pooled-logical") {
      return `pooled://rls/${tenantId}`;
    }
    if (cfg.tier === "dedicated-data-plane") {
      return `dedicated://${cfg.dedicatedStoreNamespace ?? tenantId}`;
    }
    return `sovereign://${cfg.vpcEndpointId ?? tenantId}`;
  }
}
