export interface ContractDeprecationPolicy {
  readonly deprecatedAtIso?: string;
  readonly sunsetAtIso: string;
  readonly successorPath?: string;
}
