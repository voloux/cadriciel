import { ok } from "../../result-pipeline/index.js";

import type { AdapterCapabilities, BucketPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryBucketAdapter implements BucketPort {
  readonly name = "in-memory-bucket";
  readonly capabilities: AdapterCapabilities = Object.freeze({});

  readonly #buckets = new Map<
    string,
    Map<
      string,
      Array<{
        readonly versionId: string;
        readonly data: Uint8Array;
        readonly contentType?: string;
        readonly metadata?: Readonly<Record<string, string>>;
      }>
    >
  >();
  #versionSeq = 0;

  async putObject(
    bucket: string,
    key: string,
    data: Uint8Array,
    options?: {
      readonly contentType?: string;
      readonly metadata?: Readonly<Record<string, string>>;
    },
  ): Promise<Result<{ readonly versionId: string; readonly byteLength: number }, PlatformFault>> {
    await Promise.resolve();
    this.#versionSeq += 1;
    const versionId = `v${this.#versionSeq}`;
    let store = this.#buckets.get(bucket);
    if (store === undefined) {
      store = new Map();
      this.#buckets.set(bucket, store);
    }
    let versions = store.get(key);
    if (versions === undefined) {
      versions = [];
      store.set(key, versions);
    }
    versions.push({
      versionId,
      data: new Uint8Array(data),
      ...(options?.contentType === undefined ? {} : { contentType: options.contentType }),
      ...(options?.metadata === undefined ? {} : { metadata: { ...options.metadata } }),
    });
    return ok({ versionId, byteLength: data.byteLength });
  }

  async getObject(
    bucket: string,
    key: string,
    versionId?: string,
  ): Promise<
    Result<
      {
        readonly data: Uint8Array;
        readonly versionId: string;
        readonly contentType?: string;
        readonly metadata?: Readonly<Record<string, string>>;
      } | null,
      PlatformFault
    >
  > {
    await Promise.resolve();
    const versions = this.#buckets.get(bucket)?.get(key);
    if (versions === undefined || versions.length === 0) {
      return ok(null);
    }
    const target =
      versionId === undefined
        ? versions.at(-1)
        : versions.find((entry) => entry.versionId === versionId);
    if (target === undefined) {
      return ok(null);
    }
    return ok({
      data: new Uint8Array(target.data),
      versionId: target.versionId,
      ...(target.contentType === undefined ? {} : { contentType: target.contentType }),
      ...(target.metadata === undefined ? {} : { metadata: { ...target.metadata } }),
    });
  }

  async deleteObject(bucket: string, key: string): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    return ok(this.#buckets.get(bucket)?.delete(key) ?? false);
  }

  async listObjects(
    bucket: string,
    prefix?: string,
  ): Promise<Result<readonly string[], PlatformFault>> {
    await Promise.resolve();
    const store = this.#buckets.get(bucket);
    if (store === undefined) {
      return ok([]);
    }
    const keys = [...store.keys()].filter((key) => prefix === undefined || key.startsWith(prefix));
    return ok(keys.toSorted());
  }
}
