import { err, ok, transientFault } from "../../result-pipeline/index.js";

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

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("BUCKET_ABORTED", "Bucket ping aborted."));
    }
    return ok(undefined);
  }

  async putObject(
    bucket: string,
    key: string,
    data: Uint8Array,
    options?: {
      readonly contentType?: string;
      readonly metadata?: Readonly<Record<string, string>>;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<{ readonly versionId: string; readonly byteLength: number }, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("BUCKET_ABORTED", "Bucket putObject aborted."));
    }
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
    options?: { readonly signal?: AbortSignal | undefined },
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
    if (options?.signal?.aborted === true) {
      return err(transientFault("BUCKET_ABORTED", "Bucket getObject aborted."));
    }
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

  async deleteObject(
    bucket: string,
    key: string,
    options?: {
      readonly versionId?: string | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("BUCKET_ABORTED", "Bucket deleteObject aborted."));
    }
    const store = this.#buckets.get(bucket);
    if (store === undefined) {
      return ok(false);
    }
    if (options?.versionId === undefined) {
      return ok(store.delete(key));
    }
    const versions = store.get(key);
    if (versions === undefined) {
      return ok(false);
    }
    const idx = versions.findIndex((entry) => entry.versionId === options.versionId);
    if (idx === -1) {
      return ok(false);
    }
    versions.splice(idx, 1);
    if (versions.length === 0) {
      store.delete(key);
    }
    return ok(true);
  }

  async listObjects(
    bucket: string,
    prefix?: string,
    options?: {
      readonly limit?: number | undefined;
      readonly cursor?: string | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<readonly string[], PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("BUCKET_ABORTED", "Bucket listObjects aborted."));
    }
    const store = this.#buckets.get(bucket);
    if (store === undefined) {
      return ok([]);
    }
    const sorted = [...store.keys()]
      .filter((key) => prefix === undefined || key.startsWith(prefix))
      .toSorted();
    const cursor = options?.cursor;
    const afterCursor = cursor === undefined ? sorted : sorted.filter((key) => key > cursor);
    if (options?.limit === undefined) {
      return ok(afterCursor);
    }
    const limit = Number.isFinite(options.limit) ? Math.max(0, Math.floor(options.limit)) : 0;
    return ok(afterCursor.slice(0, limit));
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#buckets.clear();
  }
}
