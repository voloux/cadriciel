import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ContractDef } from "../types/contract_def.js";
import type { ContractProtocol } from "../types/contract_protocol.js";

export function defineContract<
  TInput extends AnySchemaNode,
  TOutput extends AnySchemaNode,
  const TErrors extends readonly string[],
  const TProtocol extends ContractProtocol,
>(
  def: ContractDef<TInput, TOutput, TErrors, TProtocol>,
): ContractDef<TInput, TOutput, TErrors, TProtocol> {
  if (typeof def.path !== "string" || def.path.trim().length === 0) {
    throw new RangeError('Contract field "path" must be a non-empty string.');
  }

  if (def.auth !== undefined && !def.auth.required) {
    const publicFlag: unknown = def.auth.public;
    const justification: unknown = def.auth.auditJustification;
    if (
      publicFlag !== true ||
      typeof justification !== "string" ||
      justification.trim().length === 0
    ) {
      throw new RangeError(
        'Public contract with auth.required === false requires public: true and a non-empty "auditJustification".',
      );
    }
  }

  const positiveChecks: ReadonlyArray<readonly [string, number | undefined]> = [
    ["timeoutMs", def.timeoutMs],
    ["limits.maxBodyBytes", def.limits?.maxBodyBytes],
    ["limits.maxHeaderBytes", def.limits?.maxHeaderBytes],
    ["limits.maxConcurrency", def.limits?.maxConcurrency],
    ["rateLimit.maxRequests", def.rateLimit?.maxRequests],
    ["rateLimit.windowMs", def.rateLimit?.windowMs],
  ];
  for (const [field, value] of positiveChecks) {
    if (value !== undefined && (!Number.isFinite(value) || value <= 0)) {
      throw new RangeError(`Contract field "${field}" must be a finite positive number.`);
    }
  }

  if (def.deprecation !== undefined) {
    const isoDateRegex =
      /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;
    const dateChecks: ReadonlyArray<readonly [string, string | undefined]> = [
      ["deprecation.sunsetAtIso", def.deprecation.sunsetAtIso],
      ["deprecation.deprecatedAtIso", def.deprecation.deprecatedAtIso],
    ];
    for (const [field, value] of dateChecks) {
      if (value !== undefined) {
        const trimmed = value.trim();
        if (
          trimmed.length === 0 ||
          !isoDateRegex.test(trimmed) ||
          !Number.isFinite(Date.parse(trimmed))
        ) {
          throw new RangeError(`Contract field "${field}" must be a valid ISO-8601 date string.`);
        }
      }
    }

    const successorPath = def.deprecation.successorPath;
    if (successorPath !== undefined) {
      if (successorPath.trim().length === 0) {
        throw new RangeError('Contract field "deprecation.successorPath" must be non-empty.');
      }
      for (let idx = 0; idx < successorPath.length; idx += 1) {
        const code = successorPath.charCodeAt(idx);
        if (code <= 31 || code === 127 || code === 62) {
          throw new RangeError(
            'Contract field "deprecation.successorPath" contains forbidden header characters.',
          );
        }
      }
    }
  }

  const freezeQueue: unknown[] = [
    def.auth,
    def.rateLimit,
    def.limits,
    def.idempotency,
    def.deprecation,
    def.compression,
    def.errors,
  ];
  const visited = new Set<object>();
  while (freezeQueue.length > 0) {
    const current = freezeQueue.pop();
    if (current === null || typeof current !== "object" || visited.has(current)) {
      continue;
    }
    visited.add(current);
    if (!Object.isFrozen(current)) {
      Object.freeze(current);
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        freezeQueue.push(item);
      }
    } else {
      for (const val of Object.values(current)) {
        freezeQueue.push(val);
      }
    }
  }

  return Object.freeze(def);
}
