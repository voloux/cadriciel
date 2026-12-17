export interface BoundaryContainmentOptions {
  readonly layer: string;
  readonly operation: string;
  readonly correlationId?: string;
  readonly redactMessage?: (rawMessage: string) => string;
  readonly onUnhandledException?: (details: {
    readonly layer: string;
    readonly operation: string;
    readonly correlationId?: string;
    readonly errorName: string;
    readonly redactedMessage: string;
    readonly stack?: string;
  }) => void;
}
