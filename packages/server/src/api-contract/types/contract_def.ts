import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ContractAuthPolicy } from "./contract_auth_policy.js";
import type { ContractDeprecationPolicy } from "./contract_deprecation_policy.js";
import type { ContractIdempotencyPolicy } from "./contract_idempotency_policy.js";
import type { ContractLimitsPolicy } from "./contract_limits_policy.js";
import type { ContractProtocol } from "./contract_protocol.js";
import type { ContractRateLimitPolicy } from "./contract_rate_limit_policy.js";
import type { HttpMethod } from "./http_method.js";

export interface ContractDef<
  TInput extends AnySchemaNode = AnySchemaNode,
  TOutput extends AnySchemaNode = AnySchemaNode,
  TErrors extends readonly string[] = readonly string[],
  TProtocol extends ContractProtocol = ContractProtocol,
> {
  readonly name?: string;
  readonly protocol: TProtocol;
  readonly method?: HttpMethod;
  readonly path: string;
  readonly version?: string;
  readonly description?: string;
  readonly auth?: ContractAuthPolicy;
  readonly rateLimit?: ContractRateLimitPolicy;
  readonly limits?: ContractLimitsPolicy;
  readonly timeoutMs?: number;
  readonly idempotency?: ContractIdempotencyPolicy;
  readonly deprecation?: ContractDeprecationPolicy;
  readonly cacheControl?: string;
  readonly sloTargetMs?: number;
  readonly audit?: boolean;
  readonly compression?: { readonly enabled: boolean; readonly containsDynamicSecrets?: boolean };
  readonly input: TInput;
  readonly output: TOutput;
  readonly errors: TErrors;
}
