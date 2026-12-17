import { ok } from "../../result-pipeline/index.js";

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

  async indexDocument(
    indexName: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
    vector?: readonly number[],
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    let idx = this.#indices.get(indexName);
    if (idx === undefined) {
      idx = new Map();
      this.#indices.set(indexName, idx);
    }
    idx.set(id, {
      document: structuredClone(document),
      ...(vector === undefined ? {} : { vector: [...vector] }),
    });
    return ok(undefined);
  }

  async search(
    indexName: string,
    query: {
      readonly text?: string;
      readonly vector?: readonly number[];
      readonly tenantId?: string;
      readonly limit?: number;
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
    const idx = this.#indices.get(indexName);
    if (idx === undefined) {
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
        const serialized = JSON.stringify(entry.document).toLowerCase();
        for (const term of terms) {
          if (serialized.includes(term)) {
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
    return ok(hits.slice(0, query.limit ?? 20));
  }

  async removeDocument(indexName: string, id: string): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    return ok(this.#indices.get(indexName)?.delete(id) ?? false);
  }

  static #cosineSimilarity(left: readonly number[], right: readonly number[]): number {
    const len = Math.min(left.length, right.length);
    let dot = 0;
    let normL = 0;
    let normR = 0;
    for (let i = 0; i < len; i += 1) {
      const a = left[i] ?? 0;
      const b = right[i] ?? 0;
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
