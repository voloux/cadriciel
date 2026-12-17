import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { QueryOptions } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class QueryGuardrails {
  readonly #maxPageSize: number;

  constructor(maxPageSize = 100) {
    this.#maxPageSize = Math.max(1, maxPageSize);
  }

  validateListQuery<TRecord extends object>(
    options: QueryOptions<TRecord> | undefined,
    tenantScoped: boolean,
  ): Result<{ readonly limit: number }, PlatformFault> {
    const requestedLimit = options?.limit ?? this.#maxPageSize;
    if (requestedLimit <= 0 || requestedLimit > this.#maxPageSize) {
      return err(
        validationFault(
          [
            {
              path: "limit",
              code: "PAGE_SIZE_EXCEEDED",
              message: `Requested page size ${requestedLimit} exceeds maximum allowed ceiling of ${this.#maxPageSize}.`,
            },
          ],
          `Query page size exceeds ceiling of ${this.#maxPageSize}.`,
        ),
      );
    }

    const hasWhere = options?.where !== undefined && Object.keys(options.where).length > 0;
    if (!hasWhere && !tenantScoped && options?.allowFullScan !== true) {
      return err(
        validationFault(
          [
            {
              path: "where",
              code: "UNBOUNDED_FULL_SCAN_REJECTED",
              message:
                "Unbounded full-table scan rejected. Provide a filter predicate or explicitly attest allowFullScan: true.",
            },
          ],
          "Unbounded full-table scan rejected.",
        ),
      );
    }

    return ok({ limit: requestedLimit });
  }
}
