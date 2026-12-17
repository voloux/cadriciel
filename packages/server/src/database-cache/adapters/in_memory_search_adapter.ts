import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { AdapterCapabilities, SearchPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemorySearchAdapter implements SearchPort {
  readonly name = "in-memory-search";
  readonly capabilities: AdapterCapabilities = Object.freeze({
    fullTextSearch: true,
    vectorSearch: true,
  });

  readonly #indices = new Map<
    string,
    Map<
      string,
      { readonly document: Readonly<Record<string, unknown>>; readonly vector?: readonly number[] }
    >
  >();

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("SEARCH_ABORTED", "Search ping aborted."));
    }
    return ok(undefined);
  }

  async indexDocument(
    indexName: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
    vector?: readonly number[],
    options?: { readonly tenantId?: string | undefined; readonly signal?: AbortSignal | undefined },
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("SEARCH_ABORTED", "Search indexDocument aborted."));
    }
    let idx = this.#indices.get(indexName);
    if (idx === undefined) {
      idx = new Map();
      this.#indices.set(indexName, idx);
    }
    const storedDoc =
      options?.tenantId === undefined
        ? structuredClone(document)
        : structuredClone({ ...document, tenantId: options.tenantId });
    idx.set(id, { document: storedDoc, ...(vector === undefined ? {} : { vector: [...vector] }) });
    return ok(undefined);
  }

  async search(
    indexName: string,
    query: {
      readonly text?: string;
      readonly vector?: readonly number[];
      readonly tenantId?: string;
      readonly limit?: number;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<
    Result<
      ReadonlyArray<{
        readonly id: string;
        readonly score: number;
        readonly document: Readonly<Record<string, unknown>>;
      }>,
      PlatformFault
    >
  > {
    await Promise.resolve();
    if (query.signal?.aborted === true) {
      return err(transientFault("SEARCH_ABORTED", "Search query aborted."));
    }
    const idx = this.#indices.get(indexName);
    if (idx === undefined) {
      return ok([]);
    }
    const rawLimit = query.limit ?? 20;
    const limit = Number.isFinite(rawLimit) ? Math.max(0, Math.floor(rawLimit)) : 20;
    if (limit === 0) {
      return ok([]);
    }

    const terms = (query.text ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0);
    const hits: Array<{
      readonly id: string;
      readonly score: number;
      readonly document: Readonly<Record<string, unknown>>;
    }> = [];

    for (const [id, entry] of idx) {
      if (query.tenantId !== undefined && entry.document["tenantId"] !== query.tenantId) {
        continue;
      }
      let score = 0;
      if (terms.length > 0) {
        const searchableText = InMemorySearchAdapter.#extractFieldValues(
          entry.document,
        ).toLowerCase();
        for (const term of terms) {
          if (searchableText.includes(term)) {
            score += 1;
          }
        }
      }
      if (query.vector !== undefined && entry.vector !== undefined) {
        score += InMemorySearchAdapter.#cosineSimilarity(query.vector, entry.vector);
      }
      if (score > 0 || (terms.length === 0 && query.vector === undefined)) {
        hits.push({ id, score, document: structuredClone(entry.document) });
      }
    }

    hits.sort((left, right) => right.score - left.score);
    return ok(hits.slice(0, limit));
  }

  async removeDocument(
    indexName: string,
    id: string,
    options?: { readonly tenantId?: string | undefined; readonly signal?: AbortSignal | undefined },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("SEARCH_ABORTED", "Search removeDocument aborted."));
    }
    const idx = this.#indices.get(indexName);
    if (idx === undefined) {
      return ok(false);
    }
    if (options?.tenantId !== undefined) {
      const existing = idx.get(id);
      if (existing === undefined || existing.document["tenantId"] !== options.tenantId) {
        return ok(false);
      }
    }
    return ok(idx.delete(id));
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#indices.clear();
  }

  static #extractFieldValues(value: unknown): string {
    const parts: string[] = [];
    const stack: unknown[] = [value];
    while (stack.length > 0) {
      const current = stack.pop();
      if (typeof current === "string") {
        parts.push(current);
      } else if (typeof current === "number" || typeof current === "boolean") {
        parts.push(String(current));
      } else if (Array.isArray(current)) {
        for (const item of current) {
          stack.push(item);
        }
      } else if (typeof current === "object" && current !== null) {
        for (const fieldValue of Object.values(current)) {
          stack.push(fieldValue);
        }
      }
    }
    return parts.join(" ");
  }

  static #cosineSimilarity(left: readonly number[], right: readonly number[]): number {
    if (left.length === 0 || right.length === 0 || left.length !== right.length) {
      return 0;
    }
    let dot = 0;
    let normL = 0;
    let normR = 0;
    for (let i = 0; i < left.length; i += 1) {
      const a = left[i] ?? 0;
      const b = right[i] ?? 0;
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        return 0;
      }
      dot += a * b;
      normL += a * a;
      normR += b * b;
    }
    if (normL === 0 || normR === 0) {
      return 0;
    }
    return dot / (Math.sqrt(normL) * Math.sqrt(normR));
  }
}
