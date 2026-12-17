import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { QueryOptions } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { QueryGuardrailsConfig } from "../types/query_guardrails_config.js";

export class QueryGuardrails {
  static readonly #DEFAULT_MAX_PAGE_SIZE = 100;

  readonly #maxPageSize: number;
  readonly #defaultPageSize: number;
  readonly #maxFilterPredicates?: number;
  readonly #maxInClauseSize?: number;
  readonly #forbiddenOperators: ReadonlySet<string>;
  readonly #allowedOrderByFields?: ReadonlySet<string>;
  readonly #maxTimeoutMs?: number;

  constructor(configOrMaxPageSize: number | QueryGuardrailsConfig = 100) {
    const config: QueryGuardrailsConfig =
      typeof configOrMaxPageSize === "number"
        ? { maxPageSize: configOrMaxPageSize }
        : configOrMaxPageSize;

    const rawMaxPage = config.maxPageSize;
    this.#maxPageSize =
      rawMaxPage !== undefined && Number.isFinite(rawMaxPage) && rawMaxPage >= 1
        ? Math.trunc(rawMaxPage)
        : QueryGuardrails.#DEFAULT_MAX_PAGE_SIZE;

    const rawDefaultPage = config.defaultPageSize;
    this.#defaultPageSize =
      rawDefaultPage !== undefined && Number.isFinite(rawDefaultPage) && rawDefaultPage >= 1
        ? Math.min(this.#maxPageSize, Math.trunc(rawDefaultPage))
        : this.#maxPageSize;

    if (
      config.maxFilterPredicates !== undefined &&
      Number.isFinite(config.maxFilterPredicates) &&
      config.maxFilterPredicates >= 0
    ) {
      this.#maxFilterPredicates = Math.trunc(config.maxFilterPredicates);
    }
    if (
      config.maxInClauseSize !== undefined &&
      Number.isFinite(config.maxInClauseSize) &&
      config.maxInClauseSize >= 0
    ) {
      this.#maxInClauseSize = Math.trunc(config.maxInClauseSize);
    }
    this.#forbiddenOperators = new Set(config.forbiddenOperators ?? []);
    if (config.allowedOrderByFields !== undefined) {
      this.#allowedOrderByFields = new Set(config.allowedOrderByFields);
    }
    if (
      config.maxTimeoutMs !== undefined &&
      Number.isFinite(config.maxTimeoutMs) &&
      config.maxTimeoutMs > 0
    ) {
      this.#maxTimeoutMs = config.maxTimeoutMs;
    }
  }

  validateListQuery<TRecord extends object>(
    options: QueryOptions<TRecord> | undefined,
    tenantScoped: boolean,
  ): Result<{ readonly limit: number }, PlatformFault> {
    const requestedLimit = options?.limit ?? this.#defaultPageSize;
    const limitCheck = this.#validateLimit(requestedLimit);
    if (!limitCheck.ok) {
      return err(limitCheck.error);
    }
    const commonCheck = this.#validateCommonOptions(options, tenantScoped);
    if (!commonCheck.ok) {
      return err(commonCheck.error);
    }
    return ok({ limit: requestedLimit });
  }

  validateAggregateQuery<TRecord extends object>(
    options: QueryOptions<TRecord> | undefined,
    tenantScoped: boolean,
  ): Result<void, PlatformFault> {
    if (options?.limit !== undefined) {
      const limitCheck = this.#validateLimit(options.limit);
      if (!limitCheck.ok) {
        return err(limitCheck.error);
      }
    }
    return this.#validateCommonOptions(options, tenantScoped);
  }

  #validateLimit(requestedLimit: number): Result<void, PlatformFault> {
    if (
      !Number.isFinite(requestedLimit) ||
      !Number.isInteger(requestedLimit) ||
      requestedLimit <= 0
    ) {
      return err(
        validationFault(
          [
            {
              path: "limit",
              code: "INVALID_PAGE_SIZE",
              message: `Requested page size ${requestedLimit} must be a positive finite integer.`,
            },
          ],
          "Query page size must be a positive finite integer.",
        ),
      );
    }
    if (requestedLimit > this.#maxPageSize) {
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
    return ok(undefined);
  }

  #validateCommonOptions<TRecord extends object>(
    options: QueryOptions<TRecord> | undefined,
    tenantScoped: boolean,
  ): Result<void, PlatformFault> {
    const whereEntries = options?.where === undefined ? [] : Object.entries(options.where);
    const activePredicates = whereEntries.filter(([, predicate]) =>
      QueryGuardrails.#isActivePredicate(predicate),
    );

    if (activePredicates.length === 0 && !tenantScoped && options?.allowFullScan !== true) {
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

    if (
      this.#maxFilterPredicates !== undefined &&
      activePredicates.length > this.#maxFilterPredicates
    ) {
      return err(
        validationFault(
          [
            {
              path: "where",
              code: "TOO_MANY_FILTER_PREDICATES",
              message: `Query specifies ${activePredicates.length} filter predicates, exceeding maximum allowed ceiling of ${this.#maxFilterPredicates}.`,
            },
          ],
          `Query filter predicate count exceeds ceiling of ${this.#maxFilterPredicates}.`,
        ),
      );
    }

    for (const [field, predicate] of activePredicates) {
      if (!QueryGuardrails.#isPlainObject(predicate)) {
        continue;
      }
      for (const [op, opValue] of Object.entries(predicate)) {
        if (opValue === undefined) {
          continue;
        }
        if (this.#forbiddenOperators.has(op)) {
          return err(
            validationFault(
              [
                {
                  path: `where.${field}.${op}`,
                  code: "FORBIDDEN_QUERY_OPERATOR",
                  message: `Query operator "${op}" is forbidden on field "${field}".`,
                },
              ],
              `Forbidden query operator "${op}".`,
            ),
          );
        }
        if (
          op === "in" &&
          this.#maxInClauseSize !== undefined &&
          Array.isArray(opValue) &&
          opValue.length > this.#maxInClauseSize
        ) {
          return err(
            validationFault(
              [
                {
                  path: `where.${field}.in`,
                  code: "IN_CLAUSE_SIZE_EXCEEDED",
                  message: `Operator "in" on field "${field}" contains ${opValue.length} items, exceeding maximum allowed ceiling of ${this.#maxInClauseSize}.`,
                },
              ],
              `Query "in" clause size exceeds ceiling of ${this.#maxInClauseSize}.`,
            ),
          );
        }
      }
    }

    if (
      this.#allowedOrderByFields !== undefined &&
      options?.orderBy !== undefined &&
      !this.#allowedOrderByFields.has(options.orderBy.field)
    ) {
      return err(
        validationFault(
          [
            {
              path: "orderBy.field",
              code: "ORDER_BY_FIELD_NOT_ALLOWED",
              message: `Ordering by field "${options.orderBy.field}" is not permitted.`,
            },
          ],
          `Ordering by field "${options.orderBy.field}" is not permitted.`,
        ),
      );
    }

    if (options?.timeoutMs !== undefined) {
      if (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0) {
        return err(
          validationFault(
            [
              {
                path: "timeoutMs",
                code: "INVALID_QUERY_TIMEOUT",
                message: `Query timeout ${options.timeoutMs} must be a positive finite number.`,
              },
            ],
            "Query timeout must be a positive finite number.",
          ),
        );
      }
      if (this.#maxTimeoutMs !== undefined && options.timeoutMs > this.#maxTimeoutMs) {
        return err(
          validationFault(
            [
              {
                path: "timeoutMs",
                code: "QUERY_TIMEOUT_EXCEEDED",
                message: `Query timeout ${options.timeoutMs}ms exceeds maximum allowed ceiling of ${this.#maxTimeoutMs}ms.`,
              },
            ],
            `Query timeout exceeds ceiling of ${this.#maxTimeoutMs}ms.`,
          ),
        );
      }
    }

    return ok(undefined);
  }

  static #isActivePredicate(predicate: unknown): boolean {
    if (predicate === undefined) {
      return false;
    }
    if (QueryGuardrails.#isPlainObject(predicate)) {
      const entries = Object.entries(predicate);
      if (entries.length === 0) {
        return false;
      }
      return entries.some(([, opValue]) => opValue !== undefined);
    }
    return true;
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }
}
