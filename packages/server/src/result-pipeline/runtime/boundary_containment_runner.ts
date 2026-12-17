import { err } from "../builders/err.js";
import { internalFault } from "../builders/internal_fault.js";

import type { BoundaryContainmentOptions } from "../types/boundary_containment_options.js";
import type { PlatformFault } from "../types/platform_fault.js";
import type { Result } from "../types/result.js";

export class BoundaryContainmentRunner {
  static async run<TValue, TError>(
    options: BoundaryContainmentOptions,
    fn: () => Promise<Result<TValue, TError>> | Result<TValue, TError>,
  ): Promise<Result<TValue, TError | PlatformFault<"INTERNAL_ERROR">>> {
    try {
      return await fn();
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      const rawMessage = error instanceof Error ? error.message : String(error);
      const redactedMessage =
        options.redactMessage === undefined ? rawMessage : options.redactMessage(rawMessage);
      let stack: string | undefined;
      if (error instanceof Error && error.stack !== undefined) {
        stack =
          options.redactMessage === undefined ? error.stack : options.redactMessage(error.stack);
      }
      options.onUnhandledException?.({
        layer: options.layer,
        operation: options.operation,
        ...(options.correlationId === undefined ? {} : { correlationId: options.correlationId }),
        errorName,
        redactedMessage,
        ...(stack === undefined ? {} : { stack }),
      });
      return err(internalFault(options.correlationId));
    }
  }
}
