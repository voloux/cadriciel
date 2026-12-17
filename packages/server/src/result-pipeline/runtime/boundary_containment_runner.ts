import { err } from "../builders/err.js";
import { internalFault } from "../builders/internal_fault.js";
import { isPlatformFault } from "../guards/is_platform_fault.js";

import type { BoundaryContainmentOptions } from "../types/boundary_containment_options.js";
import type { Err } from "../types/err.js";
import type { PlatformFault } from "../types/platform_fault.js";
import type { Result } from "../types/result.js";

export class BoundaryContainmentRunner {
  static async run<TValue, TError>(
    options: BoundaryContainmentOptions,
    fn: () => Promise<Result<TValue, TError>> | Result<TValue, TError>,
  ): Promise<Result<TValue, TError | PlatformFault>> {
    try {
      return await fn();
    } catch (error) {
      return BoundaryContainmentRunner.#contain(options, error);
    }
  }

  static runSync<TValue, TError>(
    options: BoundaryContainmentOptions,
    fn: () => Result<TValue, TError>,
  ): Result<TValue, TError | PlatformFault> {
    try {
      return fn();
    } catch (error) {
      return BoundaryContainmentRunner.#contain(options, error);
    }
  }

  static #contain(options: BoundaryContainmentOptions, error: unknown): Err<PlatformFault> {
    const rawErrorName = BoundaryContainmentRunner.#extractErrorName(error);
    const rawMessage = BoundaryContainmentRunner.#extractErrorMessage(error);
    const rawStack =
      options.includeStack === false
        ? undefined
        : BoundaryContainmentRunner.#extractErrorStack(error);
    const rawCause = BoundaryContainmentRunner.#extractCauseSummary(error);

    const errorName = BoundaryContainmentRunner.#truncate(
      BoundaryContainmentRunner.#redact(rawErrorName, options.redactMessage),
      options.maxMessageLength,
    );
    const redactedMessage = BoundaryContainmentRunner.#truncate(
      BoundaryContainmentRunner.#redact(rawMessage, options.redactMessage),
      options.maxMessageLength,
    );
    const stack =
      rawStack === undefined
        ? undefined
        : BoundaryContainmentRunner.#truncate(
            BoundaryContainmentRunner.#redact(rawStack, options.redactMessage),
            options.maxStackLength,
          );
    const cause =
      rawCause === undefined
        ? undefined
        : BoundaryContainmentRunner.#truncate(
            BoundaryContainmentRunner.#redact(rawCause, options.redactMessage),
            options.maxMessageLength,
          );

    if (options.onUnhandledException !== undefined) {
      try {
        options.onUnhandledException({
          layer: options.layer,
          operation: options.operation,
          ...(options.correlationId === undefined ? {} : { correlationId: options.correlationId }),
          errorName,
          redactedMessage,
          ...(stack === undefined ? {} : { stack }),
          ...(cause === undefined ? {} : { cause }),
        });
      } catch {
        // Swallow telemetry observer failures to preserve boundary containment.
      }
    }

    if (options.mapException !== undefined) {
      try {
        const mapped = options.mapException(error);
        if (mapped !== undefined && isPlatformFault(mapped)) {
          return err(mapped);
        }
      } catch {
        // Swallow exception-mapper failures and fall back to canonical InternalFault.
      }
    }

    return err(internalFault(options.correlationId, options.defaultMessage));
  }

  static #extractErrorName(error: unknown): string {
    try {
      if (typeof error === "object" && error !== null && "name" in error) {
        const candidateName = error.name;
        if (typeof candidateName === "string" && candidateName.trim().length > 0) {
          return candidateName;
        }
      }
      if (error instanceof Error) {
        return "Error";
      }
    } catch {
      return "UnknownError";
    }
    return "UnknownError";
  }

  static #extractErrorMessage(error: unknown): string {
    try {
      if (typeof error === "object" && error !== null && "message" in error) {
        const candidateMessage = error.message;
        if (typeof candidateMessage === "string") {
          return candidateMessage;
        }
      }
    } catch {
      return "[Unserializable error]";
    }
    return BoundaryContainmentRunner.#safeStringify(error);
  }

  static #extractErrorStack(error: unknown): string | undefined {
    try {
      if (typeof error === "object" && error !== null && "stack" in error) {
        const candidateStack = error.stack;
        if (typeof candidateStack === "string") {
          return candidateStack;
        }
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  static #extractCauseSummary(error: unknown): string | undefined {
    try {
      if (typeof error !== "object" || error === null || !("cause" in error)) {
        return undefined;
      }
      const candidateCause = error.cause;
      if (candidateCause === undefined) {
        return undefined;
      }
      if (typeof candidateCause === "object" && candidateCause !== null) {
        const causeName = BoundaryContainmentRunner.#extractErrorName(candidateCause);
        const causeMessage = BoundaryContainmentRunner.#extractErrorMessage(candidateCause);
        if (causeName !== "UnknownError") {
          return causeMessage.length > 0 ? `${causeName}: ${causeMessage}` : causeName;
        }
        return causeMessage;
      }
      return BoundaryContainmentRunner.#safeStringify(candidateCause);
    } catch {
      return "[Unserializable cause]";
    }
  }

  static #safeStringify(raw: unknown): string {
    if (typeof raw === "string") {
      return raw;
    }
    if (typeof raw === "symbol") {
      return raw.toString();
    }
    if (raw === null) {
      return "null";
    }
    if (raw === undefined) {
      return "undefined";
    }
    if (typeof raw === "number" || typeof raw === "boolean" || typeof raw === "bigint") {
      return String(raw);
    }
    if (typeof raw === "function") {
      return raw.name.length > 0 ? `[Function: ${raw.name}]` : "[Function]";
    }
    const unnarrowed: unknown = raw;
    try {
      const proto: unknown = Object.getPrototypeOf(raw);
      if (
        proto !== null &&
        typeof raw === "object" &&
        "toString" in raw &&
        typeof raw.toString === "function" &&
        raw.toString !== Object.prototype.toString
      ) {
        return String(unnarrowed);
      }
      const serialized = JSON.stringify(raw);
      if (typeof serialized === "string") {
        return serialized;
      }
      return proto === null ? "[Object: null prototype]" : "[Unserializable error]";
    } catch {
      return "[Unserializable error]";
    }
  }

  static #redact(
    value: string,
    redactMessage: ((rawMessage: string) => string) | undefined,
  ): string {
    if (redactMessage === undefined) {
      return value;
    }
    try {
      const redacted = redactMessage(value);
      return typeof redacted === "string" ? redacted : "[REDACTED:FAILED]";
    } catch {
      return "[REDACTED:FAILED]";
    }
  }

  static #truncate(value: string, maxLength: number | undefined): string {
    if (maxLength === undefined || !Number.isFinite(maxLength) || maxLength < 0) {
      return value;
    }
    const limit = Math.floor(maxLength);
    if (value.length <= limit) {
      return value;
    }
    return value.slice(0, limit);
  }
}
