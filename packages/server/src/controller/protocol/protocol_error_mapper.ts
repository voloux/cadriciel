import { domainConflict } from "../../result-pipeline/index.js";

import type { ContractProtocol } from "../../api-contract/index.js";
import type { TransportResponse } from "../../ports/index.js";
import type { PlatformFault } from "../../result-pipeline/index.js";
import type { ProblemDetailsResponse } from "../types/problem_details_response.js";

export class ProtocolErrorMapper {
  static readonly #DEFAULT_PROBLEM_BASE_URI = "https://voloux.dev/problems";

  static toResponse(input: {
    readonly error: string | PlatformFault;
    readonly protocol: ContractProtocol;
    readonly path: string;
    readonly correlationId: string;
    readonly securityHeaders: Readonly<Record<string, string>>;
    readonly exposeErrorDetails?: boolean;
    readonly problemBaseUri?: string;
  }): TransportResponse {
    let fault: PlatformFault;
    if (typeof input.error === "string") {
      fault = domainConflict(input.error, `Domain conflict: ${input.error}.`, {
        correlationId: input.correlationId,
      });
    } else {
      const rawFault = input.error;
      const validRetry = ProtocolErrorMapper.#validRetryAfterMs(rawFault.retryAfterMs);
      fault = {
        code: rawFault.code,
        faultClass: rawFault.faultClass,
        message: rawFault.message,
        retryable: rawFault.retryable,
        correlationId: rawFault.correlationId ?? input.correlationId,
        ...(validRetry === undefined ? {} : { retryAfterMs: validRetry }),
        ...(rawFault.fieldErrors === undefined ? {} : { fieldErrors: rawFault.fieldErrors }),
        ...(rawFault.details === undefined ? {} : { details: rawFault.details }),
      };
    }

    const exposeDetails = input.exposeErrorDetails ?? true;
    const httpStatus = ProtocolErrorMapper.#httpStatusFor(fault);
    const grpcStatusCode = ProtocolErrorMapper.#grpcStatusFor(fault);
    const validRetryAfterMs = ProtocolErrorMapper.#validRetryAfterMs(fault.retryAfterMs);
    const detailHeaders = ProtocolErrorMapper.#extractDetailHeaders(fault.details);

    const headers: Record<string, string> = {
      ...input.securityHeaders,
      ...detailHeaders,
      "x-correlation-id": input.correlationId,
      ...(validRetryAfterMs === undefined
        ? {}
        : { "retry-after": String(Math.max(1, Math.ceil(validRetryAfterMs / 1000))) }),
    };

    const safeMessage =
      !exposeDetails && fault.faultClass === "InternalFault"
        ? "An internal server error occurred."
        : fault.message;

    if (input.protocol === "ws") {
      return {
        statusCode: httpStatus,
        headers,
        body: {
          type: "error",
          code: fault.code,
          faultClass: fault.faultClass,
          message: safeMessage,
          retryable: fault.retryable,
          correlationId: input.correlationId,
        },
      };
    }

    if (input.protocol === "grpc") {
      return {
        statusCode: httpStatus,
        grpcStatusCode,
        headers: { ...headers, "content-type": "application/grpc+json" },
        body: {
          grpcStatus: grpcStatusCode,
          code: fault.code,
          faultClass: fault.faultClass,
          message: safeMessage,
          retryable: fault.retryable,
          correlationId: input.correlationId,
        },
      };
    }

    const rawBaseUri = input.problemBaseUri ?? ProtocolErrorMapper.#DEFAULT_PROBLEM_BASE_URI;
    const baseUri = rawBaseUri.endsWith("/") ? rawBaseUri.slice(0, -1) : rawBaseUri;

    const problem: ProblemDetailsResponse = {
      type: `${baseUri}/${encodeURIComponent(fault.code.toLowerCase())}`,
      title: fault.faultClass,
      status: httpStatus,
      detail: safeMessage,
      instance: input.path,
      code: fault.code,
      faultClass: fault.faultClass,
      retryable: fault.retryable,
      ...(validRetryAfterMs === undefined ? {} : { retryAfterMs: validRetryAfterMs }),
      correlationId: input.correlationId,
      ...(exposeDetails && fault.fieldErrors !== undefined
        ? { fieldErrors: fault.fieldErrors }
        : {}),
    };

    return {
      statusCode: httpStatus,
      grpcStatusCode,
      headers: { ...headers, "content-type": "application/problem+json; charset=utf-8" },
      body: problem,
    };
  }

  static #validRetryAfterMs(retryAfterMs: number | undefined): number | undefined {
    if (retryAfterMs === undefined || !Number.isFinite(retryAfterMs) || retryAfterMs < 0) {
      return undefined;
    }
    return retryAfterMs;
  }

  static #extractDetailHeaders(
    details: Readonly<Record<string, unknown>> | undefined,
  ): Readonly<Record<string, string>> {
    if (details === undefined) {
      return {};
    }
    const extracted: Record<string, string> = {};
    const nestedHeaders = details["headers"];
    if (
      typeof nestedHeaders === "object" &&
      nestedHeaders !== null &&
      !Array.isArray(nestedHeaders)
    ) {
      for (const [key, value] of Object.entries(nestedHeaders)) {
        const lower = key.toLowerCase();
        if (
          lower !== "__proto__" &&
          lower !== "constructor" &&
          lower !== "prototype" &&
          typeof value === "string" &&
          ProtocolErrorMapper.#isSafeHeaderValue(value)
        ) {
          extracted[lower] = value;
        }
      }
    }
    for (const headerName of ["sunset", "link", "deprecation"] as const) {
      const val = details[headerName];
      if (
        extracted[headerName] === undefined &&
        typeof val === "string" &&
        ProtocolErrorMapper.#isSafeHeaderValue(val)
      ) {
        extracted[headerName] = val;
      }
    }
    return extracted;
  }

  static #isSafeHeaderValue(value: string): boolean {
    for (let idx = 0; idx < value.length; idx += 1) {
      const code = value.charCodeAt(idx);
      if (code === 10 || code === 13 || code === 0) {
        return false;
      }
    }
    return true;
  }

  static #httpStatusFor(fault: PlatformFault): number {
    if (
      fault.code === "IDEMPOTENCY_PAYLOAD_MISMATCH" ||
      fault.code === "CONCURRENCY_CONFLICT" ||
      fault.code === "IDEMPOTENCY_IN_FLIGHT"
    ) {
      return 409;
    }
    if (fault.code === "RATE_LIMIT_EXCEEDED") {
      return 429;
    }
    if (
      fault.code === "EVENT_LOOP_OVERLOADED" ||
      fault.code === "BULKHEAD_SATURATED" ||
      fault.code === "ROUTE_CONCURRENCY_EXCEEDED"
    ) {
      return 503;
    }
    if (fault.code === "OUTBOUND_TIMEOUT" || fault.code === "DEADLINE_EXCEEDED") {
      return 504;
    }
    if (fault.code === "PAYLOAD_TOO_LARGE") {
      return 413;
    }
    if (fault.code === "HEADERS_TOO_LARGE") {
      return 431;
    }
    if (fault.code === "UNSUPPORTED_MEDIA_TYPE") {
      return 415;
    }
    if (fault.code === "VERSION_EXPIRED") {
      return 410;
    }
    if (
      fault.code === "FORBIDDEN" ||
      fault.code === "INSUFFICIENT_SCOPE" ||
      fault.code === "INSUFFICIENT_ROLE" ||
      fault.code === "ENTITY_ACCESS_DENIED" ||
      fault.code === "TENANT_ISOLATION_VIOLATION"
    ) {
      return 403;
    }
    switch (fault.faultClass) {
      case "ValidationFault": {
        return 400;
      }
      case "AuthorizationFault": {
        return 401;
      }
      case "DomainConflict": {
        return 422;
      }
      case "TransientInfrastructureFault": {
        return 503;
      }
      case "InternalFault": {
        return 500;
      }
    }
  }

  static #grpcStatusFor(fault: PlatformFault): number {
    if (
      fault.code === "RATE_LIMIT_EXCEEDED" ||
      fault.code === "EVENT_LOOP_OVERLOADED" ||
      fault.code === "BULKHEAD_SATURATED" ||
      fault.code === "ROUTE_CONCURRENCY_EXCEEDED"
    ) {
      return 8; // RESOURCE_EXHAUSTED
    }
    if (fault.code === "OUTBOUND_TIMEOUT" || fault.code === "DEADLINE_EXCEEDED") {
      return 4; // DEADLINE_EXCEEDED
    }
    if (
      fault.code === "FORBIDDEN" ||
      fault.code === "INSUFFICIENT_SCOPE" ||
      fault.code === "INSUFFICIENT_ROLE" ||
      fault.code === "ENTITY_ACCESS_DENIED" ||
      fault.code === "TENANT_ISOLATION_VIOLATION"
    ) {
      return 7; // PERMISSION_DENIED
    }
    switch (fault.faultClass) {
      case "ValidationFault": {
        return 3; // INVALID_ARGUMENT
      }
      case "AuthorizationFault": {
        return 16; // UNAUTHENTICATED
      }
      case "DomainConflict": {
        return 9; // FAILED_PRECONDITION
      }
      case "TransientInfrastructureFault": {
        return 14; // UNAVAILABLE
      }
      case "InternalFault": {
        return 13; // INTERNAL
      }
    }
  }
}
