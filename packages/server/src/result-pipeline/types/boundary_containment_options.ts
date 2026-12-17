import type { PlatformFault } from "./platform_fault.js";

export interface BoundaryContainmentOptions {
  readonly layer: string;
  readonly operation: string;
  readonly correlationId?: string | undefined;
  readonly defaultMessage?: string | undefined;
  readonly includeStack?: boolean | undefined;
  readonly maxMessageLength?: number | undefined;
  readonly maxStackLength?: number | undefined;
  readonly mapException?: ((error: unknown) => PlatformFault | undefined) | undefined;
  readonly redactMessage?: ((rawMessage: string) => string) | undefined;
  readonly onUnhandledException?:
    | ((details: {
        readonly layer: string;
        readonly operation: string;
        readonly correlationId?: string | undefined;
        readonly errorName: string;
        readonly redactedMessage: string;
        readonly stack?: string | undefined;
        readonly cause?: string | undefined;
      }) => void)
    | undefined;
}
