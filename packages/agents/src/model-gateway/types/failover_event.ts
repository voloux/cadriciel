export interface FailoverEvent {
  readonly runId: string;
  readonly fromEndpointId: string;
  readonly toEndpointId: string;
  readonly fromProviderFamily: string;
  readonly toProviderFamily: string;
  readonly reason: string;
  readonly strippedThinkingSignatures: boolean;
  readonly strippedExtensions: readonly string[];
  readonly elapsedMs: number;
}
