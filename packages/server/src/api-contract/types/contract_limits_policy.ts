export interface ContractLimitsPolicy {
  readonly maxBodyBytes?: number;
  readonly maxHeaderBytes?: number;
  readonly maxConcurrency?: number;
  readonly allowedMimeTypes?: readonly string[];
}
