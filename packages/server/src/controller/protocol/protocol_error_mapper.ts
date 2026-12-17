import { domainConflict, isPlatformFault } from "../../result-pipeline/index.js";

import type { ContractProtocol } from "../../api-contract/index.js";
import type { TransportResponse } from "../../ports/index.js";
import type { PlatformFault } from "../../result-pipeline/index.js";
import type { ProblemDetailsResponse } from "../types/problem_details_response.js";

export class ProtocolErrorMapper {
  static toResponse(input: {
    readonly error: string | PlatformFault;
    readonly protocol: ContractProtocol;
    readonly path: string;
    readonly correlationId: string;
    readonly securityHeaders: Readonly<Record<string, string>>;
  }): TransportResponse {
    const fault: PlatformFault = isPlatformFault(input.error)
      ? { ...input.error, correlationId: input.error.correlationId ?? input.correlationId }
      : domainConflict(input.error, `Domain conflict: ${input.error}.`, {
          correlationId: input.correlationId,
        });

    const httpStatus = ProtocolErrorMapper.#httpStatusFor(fault);
    const grpcStatusCode = ProtocolErrorMapper.#grpcStatusFor(fault);
    const headers: Record<string, string> = {
      ...input.securityHeaders,
      "x-correlation-id": input.correlationId,
      ...(fault.retryAfterMs === undefined
        ? {}
        : { "retry-after": String(Math.max(1, Math.ceil(fault.retryAfterMs / 1000))) }),
    };

    if (input.protocol === "ws") {
      return {
        statusCode: httpStatus,
        headers,
        body: {
          type: "error",
          code: fault.code,
          faultClass: fault.faultClass,
          message: fault.message,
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
          message: fault.message,
          retryable: fault.retryable,
          correlationId: input.correlationId,
        },
      };
    }

    const problem: ProblemDetailsResponse = {
      type: `https://voloux.dev/problems/${fault.code.toLowerCase()}`,
      title: fault.faultClass,
      status: httpStatus,
      detail: fault.message,
      instance: input.path,
      code: fault.code,
      faultClass: fault.faultClass,
      retryable: fault.retryable,
      ...(fault.retryAfterMs === undefined ? {} : { retryAfterMs: fault.retryAfterMs }),
      correlationId: input.correlationId,
      ...(fault.fieldErrors === undefined ? {} : { fieldErrors: fault.fieldErrors }),
    };

    return {
      statusCode: httpStatus,
      grpcStatusCode,
      headers: { ...headers, "content-type": "application/problem+json; charset=utf-8" },
      body: problem,
    };
  }

  static #httpStatusFor(fault: PlatformFault): number {
    if (fault.code === "IDEMPOTENCY_PAYLOAD_MISMATCH" || fault.code === "CONCURRENCY_CONFLICT") {
      return 409;
    }
    if (fault.code === "IDEMPOTENCY_IN_FLIGHT") {
      return 409;
    }
    if (fault.code === "RATE_LIMIT_EXCEEDED") {
      return 429;
    }
    if (fault.code === "EVENT_LOOP_OVERLOADED" || fault.code === "BULKHEAD_SATURATED") {
      return 503;
    }
    if (fault.code === "PAYLOAD_TOO_LARGE") {
      return 413;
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
      fault.code === "ENTITY_ACCESS_DENIED"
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
    if (fault.code === "RATE_LIMIT_EXCEEDED" || fault.code === "EVENT_LOOP_OVERLOADED") {
      return 8; // RESOURCE_EXHAUSTED
    }
    if (
      fault.code === "FORBIDDEN" ||
      fault.code === "INSUFFICIENT_SCOPE" ||
      fault.code === "INSUFFICIENT_ROLE"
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
