import { err, internalFault, ok, validationFault } from "../../result-pipeline/index.js";

import type { CryptoProviderPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode } from "../../schema-engine/index.js";

export class FieldEncryptionTransform {
  static readonly #ENCRYPTED_PREFIX = "vqenc:v1:";
  static readonly #BLIND_INDEX_SUFFIX = "__bidx";
  static readonly #UNSUPPORTED_BLIND_INDEX_OPS: readonly string[] = [
    "gt",
    "gte",
    "lt",
    "lte",
    "contains",
  ];

  readonly #encryptedFields: ReadonlySet<string>;
  readonly #blindIndexedFields: ReadonlySet<string>;
  readonly #crypto?: CryptoProviderPort;
  readonly #encryptionProfile: string;
  readonly #blindIndexProfile: string;
  readonly #blindIndexScopeMode: "tenant-field" | "global";
  readonly #strictDecrypt: boolean;

  constructor(options: {
    readonly schema?: AnySchemaNode;
    readonly encryptedFields?: readonly string[];
    readonly blindIndexedFields?: readonly string[];
    readonly crypto?: CryptoProviderPort;
    readonly encryptionProfile?: string;
    readonly blindIndexProfile?: string;
    readonly blindIndexScopeMode?: "tenant-field" | "global";
    readonly strictDecrypt?: boolean;
  }) {
    const encSet = new Set<string>(options.encryptedFields ?? []);
    const bidxSet = new Set<string>(options.blindIndexedFields ?? []);
    if (options.schema?.metadata.shape !== undefined) {
      for (const [key, fieldNode] of Object.entries(options.schema.metadata.shape)) {
        if (fieldNode.metadata.encrypted) {
          encSet.add(key);
        }
        if (fieldNode.metadata.blindIndexed) {
          bidxSet.add(key);
        }
      }
    }
    this.#encryptedFields = encSet;
    this.#blindIndexedFields = bidxSet;
    if (options.crypto !== undefined) {
      this.#crypto = options.crypto;
    }
    this.#encryptionProfile = options.encryptionProfile ?? "fieldEncryption";
    this.#blindIndexProfile = options.blindIndexProfile ?? "blindIndex";
    this.#blindIndexScopeMode = options.blindIndexScopeMode ?? "tenant-field";
    this.#strictDecrypt = options.strictDecrypt ?? false;
  }

  async encryptRecord(
    record: Readonly<Record<string, unknown>>,
    scopeKey?: string,
    recordId?: string,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (this.#encryptedFields.size === 0 && this.#blindIndexedFields.size === 0) {
      return ok(record);
    }
    if (this.#crypto === undefined) {
      return err(
        internalFault(
          undefined,
          "CryptoProviderPort is required when encryptedFields or blindIndexedFields are configured.",
          {
            encryptedFields: [...this.#encryptedFields],
            blindIndexedFields: [...this.#blindIndexedFields],
          },
        ),
      );
    }

    const crypto = this.#crypto;
    const output: Record<string, unknown> = { ...record };
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#blindIndexedFields) {
      if (!Object.hasOwn(record, field)) {
        continue;
      }
      const value = record[field];
      if (value === null) {
        output[`${field}${FieldEncryptionTransform.#BLIND_INDEX_SUFFIX}`] = null;
      } else if (
        typeof value === "string" &&
        !value.startsWith(FieldEncryptionTransform.#ENCRYPTED_PREFIX)
      ) {
        const domainInput = this.#formatBlindIndexInput(field, value, scopeKey);
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.computeBlindIndex(this.#blindIndexProfile, domainInput);
            if (!res.ok) {
              return err(res.error);
            }
            output[`${field}${FieldEncryptionTransform.#BLIND_INDEX_SUFFIX}`] = res.value;
            return ok(undefined);
          })(),
        );
      }
    }

    for (const field of this.#encryptedFields) {
      const value = record[field];
      if (value === undefined || value === null) {
        continue;
      }
      if (
        typeof value === "string" &&
        value.startsWith(FieldEncryptionTransform.#ENCRYPTED_PREFIX)
      ) {
        continue;
      }
      const serialized = FieldEncryptionTransform.#serializeFieldValue(field, value);
      if (!serialized.ok) {
        return err(serialized.error);
      }
      const aad = FieldEncryptionTransform.#buildFieldAad(scopeKey, record, field, recordId);
      tasks.push(
        (async (): Promise<Result<void, PlatformFault>> => {
          const res = await crypto.encryptEnvelope(this.#encryptionProfile, serialized.value, aad);
          if (!res.ok) {
            return err(res.error);
          }
          output[field] =
            `${FieldEncryptionTransform.#ENCRYPTED_PREFIX}${Buffer.from(res.value).toString("base64")}`;
          return ok(undefined);
        })(),
      );
    }

    const results = await Promise.all(tasks);
    for (const res of results) {
      if (!res.ok) {
        return err(res.error);
      }
    }
    return ok(output);
  }

  async decryptRecord(
    record: Readonly<Record<string, unknown>>,
    scopeKey?: string,
    recordId?: string,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (this.#encryptedFields.size === 0) {
      return ok(FieldEncryptionTransform.#stripBlindIndexColumns(record));
    }
    if (this.#crypto === undefined) {
      return err(
        internalFault(
          undefined,
          "CryptoProviderPort is required to decrypt records when encryptedFields are configured.",
          { encryptedFields: [...this.#encryptedFields] },
        ),
      );
    }

    const crypto = this.#crypto;
    const output: Record<string, unknown> = {
      ...FieldEncryptionTransform.#stripBlindIndexColumns(record),
    };
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#encryptedFields) {
      const rawValue = record[field];
      if (rawValue === undefined || rawValue === null) {
        continue;
      }
      if (
        typeof rawValue === "string" &&
        rawValue.startsWith(FieldEncryptionTransform.#ENCRYPTED_PREFIX)
      ) {
        const encoded = rawValue.slice(FieldEncryptionTransform.#ENCRYPTED_PREFIX.length);
        const envelopeBytes = Buffer.from(encoded, "base64");
        const aad = FieldEncryptionTransform.#buildFieldAad(scopeKey, record, field, recordId);
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.decryptEnvelope(this.#encryptionProfile, envelopeBytes, aad);
            if (!res.ok) {
              return err(res.error);
            }
            const parsed = FieldEncryptionTransform.#deserializeFieldValue(field, res.value);
            if (!parsed.ok) {
              return err(parsed.error);
            }
            output[field] = parsed.value;
            return ok(undefined);
          })(),
        );
      } else if (this.#strictDecrypt) {
        return err(
          internalFault(
            undefined,
            `Encrypted field "${field}" does not contain a valid encrypted envelope.`,
            { field },
          ),
        );
      }
    }

    const results = await Promise.all(tasks);
    for (const res of results) {
      if (!res.ok) {
        return err(res.error);
      }
    }
    return ok(output);
  }

  async reEncryptStaleFields(
    record: Readonly<Record<string, unknown>>,
    scopeKey?: string,
    recordId?: string,
  ): Promise<
    Result<
      {
        readonly record: Readonly<Record<string, unknown>>;
        readonly rotatedFields: readonly string[];
      },
      PlatformFault
    >
  > {
    if (this.#encryptedFields.size === 0) {
      return ok({ record, rotatedFields: [] });
    }
    if (this.#crypto === undefined) {
      return err(
        internalFault(
          undefined,
          "CryptoProviderPort is required to re-encrypt stale fields when encryptedFields are configured.",
          { encryptedFields: [...this.#encryptedFields] },
        ),
      );
    }

    const crypto = this.#crypto;
    const output: Record<string, unknown> = { ...record };
    const rotatedFields: string[] = [];
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#encryptedFields) {
      const rawValue = record[field];
      if (
        typeof rawValue === "string" &&
        rawValue.startsWith(FieldEncryptionTransform.#ENCRYPTED_PREFIX)
      ) {
        const encoded = rawValue.slice(FieldEncryptionTransform.#ENCRYPTED_PREFIX.length);
        const envelopeBytes = Buffer.from(encoded, "base64");
        const aad = FieldEncryptionTransform.#buildFieldAad(scopeKey, record, field, recordId);
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.reEncryptIfStale(this.#encryptionProfile, envelopeBytes, aad);
            if (!res.ok) {
              return err(res.error);
            }
            if (res.value.rotated) {
              output[field] =
                `${FieldEncryptionTransform.#ENCRYPTED_PREFIX}${Buffer.from(res.value.envelope).toString("base64")}`;
              rotatedFields.push(field);
            }
            return ok(undefined);
          })(),
        );
      }
    }

    const results = await Promise.all(tasks);
    for (const res of results) {
      if (!res.ok) {
        return err(res.error);
      }
    }
    return ok({ record: output, rotatedFields });
  }

  async rewriteWhereForBlindIndex(
    where: Readonly<Record<string, unknown>> | undefined,
    scopeKey?: string,
  ): Promise<Result<Readonly<Record<string, unknown>> | undefined, PlatformFault>> {
    if (where === undefined) {
      return ok(undefined);
    }

    for (const [field, predicate] of Object.entries(where)) {
      if (predicate === undefined) {
        continue;
      }
      if (this.#encryptedFields.has(field) && !this.#blindIndexedFields.has(field)) {
        return err(
          validationFault(
            [
              {
                path: `where.${field}`,
                code: "ENCRYPTED_FIELD_NOT_QUERYABLE",
                message: `Field "${field}" is encrypted without a blind index and cannot be filtered in queries.`,
              },
            ],
            `Cannot filter on encrypted non-indexed field "${field}".`,
          ),
        );
      }
    }

    if (this.#blindIndexedFields.size === 0) {
      return ok(where);
    }

    const hasBlindIndexedFilter = [...this.#blindIndexedFields].some(
      (field) => where[field] !== undefined,
    );
    if (this.#crypto === undefined) {
      if (hasBlindIndexedFilter) {
        return err(
          internalFault(
            undefined,
            "CryptoProviderPort is required to rewrite queries on blind-indexed fields.",
            { blindIndexedFields: [...this.#blindIndexedFields] },
          ),
        );
      }
      return ok(where);
    }

    const crypto = this.#crypto;
    const rewritten: Record<string, unknown> = { ...where };
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#blindIndexedFields) {
      const predicate = where[field];
      if (predicate === undefined) {
        continue;
      }
      const bidxColumn = `${field}${FieldEncryptionTransform.#BLIND_INDEX_SUFFIX}`;

      if (predicate === null) {
        Reflect.deleteProperty(rewritten, field);
        rewritten[bidxColumn] = null;
        continue;
      }

      if (typeof predicate === "string") {
        const domainInput = this.#formatBlindIndexInput(field, predicate, scopeKey);
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.computeBlindIndex(this.#blindIndexProfile, domainInput);
            if (!res.ok) {
              return err(res.error);
            }
            Reflect.deleteProperty(rewritten, field);
            rewritten[bidxColumn] = res.value;
            return ok(undefined);
          })(),
        );
        continue;
      }

      if (FieldEncryptionTransform.#isPlainObject(predicate)) {
        for (const unsupportedOp of FieldEncryptionTransform.#UNSUPPORTED_BLIND_INDEX_OPS) {
          if (predicate[unsupportedOp] !== undefined) {
            return err(
              validationFault(
                [
                  {
                    path: `where.${field}.${unsupportedOp}`,
                    code: "UNSUPPORTED_BLIND_INDEX_OPERATOR",
                    message: `Operator "${unsupportedOp}" is not supported on blind-indexed field "${field}".`,
                  },
                ],
                `Unsupported query operator "${unsupportedOp}" on blind-indexed field "${field}".`,
              ),
            );
          }
        }
        for (const [opKey, opVal] of Object.entries(predicate)) {
          if (opVal !== undefined && opKey !== "eq" && opKey !== "neq" && opKey !== "in") {
            return err(
              validationFault(
                [
                  {
                    path: `where.${field}.${opKey}`,
                    code: "UNSUPPORTED_BLIND_INDEX_OPERATOR",
                    message: `Operator "${opKey}" is not supported on blind-indexed field "${field}".`,
                  },
                ],
                `Unsupported query operator "${opKey}" on blind-indexed field "${field}".`,
              ),
            );
          }
        }

        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const opRes = await this.#rewriteOperatorPredicate(crypto, field, predicate, scopeKey);
            if (!opRes.ok) {
              return err(opRes.error);
            }
            Reflect.deleteProperty(rewritten, field);
            rewritten[bidxColumn] = opRes.value;
            return ok(undefined);
          })(),
        );
        continue;
      }

      return err(
        validationFault(
          [
            {
              path: `where.${field}`,
              code: "INVALID_BLIND_INDEX_PREDICATE",
              message: `Blind-indexed field "${field}" only supports string, null, or equality/in operator predicates.`,
            },
          ],
          `Invalid filter predicate on blind-indexed field "${field}".`,
        ),
      );
    }

    const results = await Promise.all(tasks);
    for (const res of results) {
      if (!res.ok) {
        return err(res.error);
      }
    }
    return ok(rewritten);
  }

  async #rewriteOperatorPredicate(
    crypto: CryptoProviderPort,
    field: string,
    predicate: Readonly<Record<string, unknown>>,
    scopeKey: string | undefined,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    const rewrittenOp: Record<string, unknown> = {};

    if (predicate["eq"] !== undefined) {
      const eqRes = await this.#hashScalarOperand(crypto, field, "eq", predicate["eq"], scopeKey);
      if (!eqRes.ok) {
        return err(eqRes.error);
      }
      rewrittenOp["eq"] = eqRes.value;
    }

    if (predicate["neq"] !== undefined) {
      const neqRes = await this.#hashScalarOperand(
        crypto,
        field,
        "neq",
        predicate["neq"],
        scopeKey,
      );
      if (!neqRes.ok) {
        return err(neqRes.error);
      }
      rewrittenOp["neq"] = neqRes.value;
    }

    if (predicate["in"] !== undefined) {
      const inVal = predicate["in"];
      if (!Array.isArray(inVal)) {
        return err(
          validationFault(
            [
              {
                path: `where.${field}.in`,
                code: "INVALID_BLIND_INDEX_PREDICATE",
                message: `Operator "in" on blind-indexed field "${field}" must be an array.`,
              },
            ],
            `Invalid "in" operator on blind-indexed field "${field}".`,
          ),
        );
      }
      const hashedItems: Array<string | null> = [];
      const itemResults = await Promise.all(
        inVal.map(async (item) => this.#hashScalarOperand(crypto, field, "in", item, scopeKey)),
      );
      for (const itemRes of itemResults) {
        if (!itemRes.ok) {
          return err(itemRes.error);
        }
        hashedItems.push(itemRes.value);
      }
      rewrittenOp["in"] = hashedItems;
    }

    return ok(rewrittenOp);
  }

  async #hashScalarOperand(
    crypto: CryptoProviderPort,
    field: string,
    op: string,
    operand: unknown,
    scopeKey: string | undefined,
  ): Promise<Result<string | null, PlatformFault>> {
    if (operand === null) {
      return ok(null);
    }
    if (typeof operand !== "string") {
      return err(
        validationFault(
          [
            {
              path: `where.${field}.${op}`,
              code: "INVALID_BLIND_INDEX_PREDICATE",
              message: `Operator "${op}" on blind-indexed field "${field}" requires string or null values.`,
            },
          ],
          `Invalid "${op}" operand on blind-indexed field "${field}".`,
        ),
      );
    }
    const domainInput = this.#formatBlindIndexInput(field, operand, scopeKey);
    const res = await crypto.computeBlindIndex(this.#blindIndexProfile, domainInput);
    if (!res.ok) {
      return err(res.error);
    }
    return ok(res.value);
  }

  #formatBlindIndexInput(field: string, value: string, scopeKey: string | undefined): string {
    if (this.#blindIndexScopeMode === "global") {
      return value;
    }
    return `${scopeKey ?? "global"}:${field}:${value}`;
  }

  static #buildFieldAad(
    scopeKey: string | undefined,
    record: Readonly<Record<string, unknown>>,
    field: string,
    explicitRecordId: string | undefined,
  ): Buffer {
    let resolvedRecordId: string | undefined;
    if (explicitRecordId !== undefined && explicitRecordId.length > 0) {
      resolvedRecordId = explicitRecordId;
    } else if (typeof record["id"] === "string" && record["id"].length > 0) {
      resolvedRecordId = record["id"];
    }
    let aadString: string;
    if (scopeKey !== undefined && resolvedRecordId !== undefined) {
      aadString = `${scopeKey}:${resolvedRecordId}:${field}`;
    } else if (scopeKey !== undefined) {
      aadString = `${scopeKey}:${field}`;
    } else if (resolvedRecordId !== undefined) {
      aadString = `${resolvedRecordId}:${field}`;
    } else {
      aadString = field;
    }
    return Buffer.from(aadString, "utf8");
  }

  static #serializeFieldValue(field: string, value: unknown): Result<Buffer, PlatformFault> {
    try {
      const json = JSON.stringify(value);
      if (typeof json !== "string") {
        return err(
          internalFault(undefined, `Encrypted field "${field}" is not JSON-serializable.`, {
            field,
          }),
        );
      }
      return ok(Buffer.from(json, "utf8"));
    } catch {
      return err(
        internalFault(undefined, `Failed to serialize encrypted field "${field}".`, { field }),
      );
    }
  }

  static #deserializeFieldValue(
    field: string,
    plaintext: Uint8Array,
  ): Result<unknown, PlatformFault> {
    try {
      const parsed: unknown = JSON.parse(Buffer.from(plaintext).toString("utf8"));
      return ok(parsed);
    } catch {
      return err(
        internalFault(undefined, `Failed to deserialize decrypted payload for field "${field}".`, {
          field,
        }),
      );
    }
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  static #stripBlindIndexColumns(
    record: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      if (!key.endsWith(FieldEncryptionTransform.#BLIND_INDEX_SUFFIX)) {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }
}
