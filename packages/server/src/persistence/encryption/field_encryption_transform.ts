import { err, ok } from "../../result-pipeline/index.js";

import type { CryptoProviderPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode } from "../../schema-engine/index.js";

export class FieldEncryptionTransform {
  static readonly #ENCRYPTED_PREFIX = "vqenc:v1:";
  static readonly #BLIND_INDEX_SUFFIX = "__bidx";

  readonly #encryptedFields: ReadonlySet<string>;
  readonly #blindIndexedFields: ReadonlySet<string>;
  readonly #crypto?: CryptoProviderPort;

  constructor(options: {
    readonly schema?: AnySchemaNode;
    readonly encryptedFields?: readonly string[];
    readonly blindIndexedFields?: readonly string[];
    readonly crypto?: CryptoProviderPort;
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
  }

  async encryptRecord(
    record: Readonly<Record<string, unknown>>,
    aadText?: string,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (
      this.#crypto === undefined ||
      (this.#encryptedFields.size === 0 && this.#blindIndexedFields.size === 0)
    ) {
      return ok(record);
    }
    const crypto = this.#crypto;
    const output: Record<string, unknown> = { ...record };
    const aad = aadText === undefined ? undefined : Buffer.from(aadText, "utf8");
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#blindIndexedFields) {
      const value = record[field];
      if (typeof value === "string") {
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.computeBlindIndex("blindIndex", value);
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
      if (value !== undefined && value !== null) {
        const serialized = Buffer.from(JSON.stringify(value), "utf8");
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.encryptEnvelope("fieldEncryption", serialized, aad);
            if (!res.ok) {
              return err(res.error);
            }
            output[field] =
              `${FieldEncryptionTransform.#ENCRYPTED_PREFIX}${Buffer.from(res.value).toString("base64")}`;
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
    return ok(output);
  }

  async decryptRecord(
    record: Readonly<Record<string, unknown>>,
    aadText?: string,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (this.#crypto === undefined || this.#encryptedFields.size === 0) {
      return ok(FieldEncryptionTransform.#stripBlindIndexColumns(record));
    }
    const crypto = this.#crypto;
    const output: Record<string, unknown> = {
      ...FieldEncryptionTransform.#stripBlindIndexColumns(record),
    };
    const aad = aadText === undefined ? undefined : Buffer.from(aadText, "utf8");
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#encryptedFields) {
      const rawValue = record[field];
      if (
        typeof rawValue === "string" &&
        rawValue.startsWith(FieldEncryptionTransform.#ENCRYPTED_PREFIX)
      ) {
        const encoded = rawValue.slice(FieldEncryptionTransform.#ENCRYPTED_PREFIX.length);
        const envelopeBytes = Buffer.from(encoded, "base64");
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.decryptEnvelope("fieldEncryption", envelopeBytes, aad);
            if (!res.ok) {
              return err(res.error);
            }
            output[field] = JSON.parse(Buffer.from(res.value).toString("utf8"));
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
    return ok(output);
  }

  async rewriteWhereForBlindIndex(
    where: Readonly<Record<string, unknown>> | undefined,
  ): Promise<Result<Readonly<Record<string, unknown>> | undefined, PlatformFault>> {
    if (where === undefined || this.#crypto === undefined || this.#blindIndexedFields.size === 0) {
      return ok(where);
    }
    const crypto = this.#crypto;
    const rewritten: Record<string, unknown> = { ...where };
    const tasks: Array<Promise<Result<void, PlatformFault>>> = [];

    for (const field of this.#blindIndexedFields) {
      const predicate = where[field];
      if (typeof predicate === "string") {
        tasks.push(
          (async (): Promise<Result<void, PlatformFault>> => {
            const res = await crypto.computeBlindIndex("blindIndex", predicate);
            if (!res.ok) {
              return err(res.error);
            }
            Reflect.deleteProperty(rewritten, field);
            rewritten[`${field}${FieldEncryptionTransform.#BLIND_INDEX_SUFFIX}`] = res.value;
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
    return ok(rewritten);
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
