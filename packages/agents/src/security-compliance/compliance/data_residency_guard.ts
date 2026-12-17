import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { DataResidencyPolicy } from "../types/data_residency_policy.js";

export class DataResidencyGuard {
  static validateEndpoint(
    endpoint: {
      readonly id: string;
      readonly region: string;
      readonly zdrCertified: boolean;
      readonly cmekSupported?: boolean;
    },
    policy: DataResidencyPolicy,
  ): Result<void, AgentPlatformError> {
    if (policy.allowedRegions.length > 0 && !policy.allowedRegions.includes(endpoint.region)) {
      return err(
        createAgentError(
          "DATA_RESIDENCY_VIOLATION",
          `Endpoint "${endpoint.id}" in region "${endpoint.region}" violates allowed regions [${policy.allowedRegions.join(", ")}].`,
        ),
      );
    }
    if (policy.zdrProvidersOnly && !endpoint.zdrCertified) {
      return err(
        createAgentError(
          "ZDR_VIOLATION",
          `Endpoint "${endpoint.id}" lacks verified Zero-Data-Retention (ZDR) agreement.`,
        ),
      );
    }
    if (policy.cmekKeyId !== undefined && endpoint.cmekSupported === false) {
      return err(
        createAgentError(
          "COMPLIANCE_VIOLATION",
          `Endpoint "${endpoint.id}" does not support required CMEK key "${policy.cmekKeyId}".`,
        ),
      );
    }
    return ok(undefined);
  }
}
