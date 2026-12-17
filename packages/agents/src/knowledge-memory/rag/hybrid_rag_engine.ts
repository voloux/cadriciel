import { createHash } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type {
  AgentPlatformError,
  CallerPrincipal,
  CitedChunk,
  ClockPort,
  RagQuery,
  Result,
  ToolDescriptor,
} from "../../contracts/index.js";
import type { RagCollectionSpec } from "../types/rag_collection_spec.js";
import type { RagDocumentInput } from "../types/rag_document_input.js";
import type { StoredRagChunk } from "../types/stored_rag_chunk.js";

export class HybridRagEngine {
  static readonly MAX_ACL_CACHE_TTL_MS = 60_000;

  readonly #collections = new Map<string, RagCollectionSpec>();
  readonly #activeIndexes = new Map<string, Map<string, StoredRagChunk[]>>();
  readonly #shadowIndexes = new Map<
    string,
    {
      readonly newProfile: string;
      readonly newSnapshotId: string;
      readonly chunksByTenant: Map<string, StoredRagChunk[]>;
    }
  >();
  readonly #aclCache = new Map<
    string,
    { readonly principal: CallerPrincipal; readonly cachedAtMs: number }
  >();
  readonly #embedder: (
    profile: string,
    texts: readonly string[],
  ) => Promise<ReadonlyArray<readonly number[]>>;
  readonly #reranker?: (
    query: string,
    chunks: readonly CitedChunk[],
  ) => Promise<readonly CitedChunk[]>;
  readonly #clock: ClockPort;

  constructor(options?: {
    readonly embedder?: (
      profile: string,
      texts: readonly string[],
    ) => Promise<ReadonlyArray<readonly number[]>>;
    readonly reranker?: (
      query: string,
      chunks: readonly CitedChunk[],
    ) => Promise<readonly CitedChunk[]>;
    readonly clock?: ClockPort;
  }) {
    this.#embedder = options?.embedder ?? HybridRagEngine.#defaultEmbedder;
    if (options?.reranker !== undefined) {
      this.#reranker = options.reranker;
    }
    this.#clock = options?.clock ?? new SystemClock();
  }

  createCollection(spec: RagCollectionSpec): Result<RagCollectionSpec, AgentPlatformError> {
    if (spec.embeddingSnapshotId.trim().length === 0) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `RAG collection "${spec.collectionId}" must pin an exact embeddingSnapshotId.`,
        ),
      );
    }
    const clampedTtl = Math.min(
      spec.aclCacheTtlMs ?? HybridRagEngine.MAX_ACL_CACHE_TTL_MS,
      HybridRagEngine.MAX_ACL_CACHE_TTL_MS,
    );
    const normalized: RagCollectionSpec = { ...spec, aclCacheTtlMs: clampedTtl };
    this.#collections.set(spec.collectionId, normalized);
    if (!this.#activeIndexes.has(spec.collectionId)) {
      this.#activeIndexes.set(spec.collectionId, new Map());
    }
    return ok(normalized);
  }

  getCollection(collectionId: string): RagCollectionSpec | undefined {
    return this.#collections.get(collectionId);
  }

  async ingestDocument(
    collectionId: string,
    doc: RagDocumentInput,
  ): Promise<Result<readonly CitedChunk[], AgentPlatformError>> {
    const spec = this.#collections.get(collectionId);
    const tenantIndex = this.#activeIndexes.get(collectionId);
    if (spec === undefined || tenantIndex === undefined) {
      return err(createAgentError("NOT_FOUND", `RAG collection "${collectionId}" does not exist.`));
    }

    const chunkSize = doc.chunkSizeChars ?? 400;
    const overlap = Math.min(doc.chunkOverlapChars ?? 60, Math.floor(chunkSize / 2));
    const slices: Array<{ readonly text: string; readonly start: number; readonly end: number }> =
      [];

    if (doc.content.length <= chunkSize) {
      slices.push({ text: doc.content, start: 0, end: doc.content.length });
    } else {
      let cursor = 0;
      while (cursor < doc.content.length) {
        const end = Math.min(doc.content.length, cursor + chunkSize);
        slices.push({ text: doc.content.slice(cursor, end), start: cursor, end });
        if (end >= doc.content.length) {
          break;
        }
        cursor = end - overlap;
      }
    }

    const vectors = await this.#embedder(
      spec.embeddingProfile,
      slices.map((slice) => slice.text),
    );
    const docHash = createHash("sha256").update(doc.content).digest("hex");
    const timestamp = this.#clock.nowIso();
    const parentChunkId = `${doc.documentId}:parent`;

    let tenantBucket = tenantIndex.get(doc.acl.tenantId);
    if (tenantBucket === undefined) {
      tenantBucket = [];
      tenantIndex.set(doc.acl.tenantId, tenantBucket);
    }

    const stored: StoredRagChunk[] = [];
    for (let idx = 0; idx < slices.length; idx += 1) {
      const slice = slices[idx];
      const vec = vectors[idx];
      if (slice === undefined || vec === undefined) {
        continue;
      }
      const chunkId = `${doc.documentId}:c${idx}`;
      const offset =
        doc.pageNumber !== undefined
          ? `page=${doc.pageNumber};bytes=${slice.start}-${slice.end}`
          : `bytes=${slice.start}-${slice.end}`;
      const entry: StoredRagChunk = {
        chunkId,
        collectionId,
        documentId: doc.documentId,
        documentHash: docHash,
        parentChunkId,
        content: slice.text,
        lowerContent: slice.text.toLowerCase(),
        termFreqs: HybridRagEngine.#tokenizeFreqs(slice.text),
        vector: vec,
        sourceUri: doc.sourceUri,
        offset,
        timestamp,
        metadata: { ...doc.metadata, mimeType: doc.mimeType, docHash },
        entities: doc.entities ?? [],
        acl: doc.acl,
        allowedUsersSet: new Set(doc.acl.allowedUsers),
        allowedGroupsSet: new Set(doc.acl.allowedGroups),
        allowedRolesSet: new Set(doc.acl.allowedRoles),
      };
      tenantBucket.push(entry);
      stored.push(entry);
    }

    return ok(stored.map((item) => HybridRagEngine.#toCitedChunk(item, 1)));
  }

  async startShadowReindex(input: {
    readonly collectionId: string;
    readonly newEmbeddingProfile: string;
    readonly newEmbeddingSnapshotId: string;
  }): Promise<Result<{ readonly reindexedChunks: number }, AgentPlatformError>> {
    const active = this.#activeIndexes.get(input.collectionId);
    if (active === undefined) {
      return err(
        createAgentError("NOT_FOUND", `RAG collection "${input.collectionId}" does not exist.`),
      );
    }
    const shadowMap = new Map<string, StoredRagChunk[]>();
    const tenantEntries = [...active.entries()];
    const rebuiltEntries = await Promise.all(
      tenantEntries.map(async ([tenantId, chunks]) => {
        const vectors = await this.#embedder(
          input.newEmbeddingProfile,
          chunks.map((chunk) => chunk.content),
        );
        const rebuilt = chunks.map((chunk, idx) => ({
          ...chunk,
          vector: vectors[idx] ?? chunk.vector,
        }));
        return { tenantId, rebuilt };
      }),
    );
    let count = 0;
    for (const item of rebuiltEntries) {
      shadowMap.set(item.tenantId, item.rebuilt);
      count += item.rebuilt.length;
    }
    this.#shadowIndexes.set(input.collectionId, {
      newProfile: input.newEmbeddingProfile,
      newSnapshotId: input.newEmbeddingSnapshotId,
      chunksByTenant: shadowMap,
    });
    return ok({ reindexedChunks: count });
  }

  async swapShadowIndex(input: {
    readonly collectionId: string;
    readonly minRecallThreshold: number;
    readonly verificationQueries: ReadonlyArray<{
      readonly query: RagQuery;
      readonly principal: CallerPrincipal;
      readonly expectedDocumentId: string;
    }>;
  }): Promise<Result<{ readonly recall: number; readonly swapped: boolean }, AgentPlatformError>> {
    const shadow = this.#shadowIndexes.get(input.collectionId);
    const spec = this.#collections.get(input.collectionId);
    if (shadow === undefined || spec === undefined) {
      return err(
        createAgentError(
          "NOT_FOUND",
          `No pending shadow index for collection "${input.collectionId}".`,
        ),
      );
    }
    const checks = await Promise.all(
      input.verificationQueries.map(async (sample) => {
        const res = await this.#queryFromTenantMap(
          shadow.chunksByTenant,
          spec,
          sample.query,
          sample.principal,
        );
        return res.some((chunk) => chunk.documentId === sample.expectedDocumentId);
      }),
    );
    const hits = checks.filter(Boolean).length;
    const recall =
      input.verificationQueries.length === 0 ? 1 : hits / input.verificationQueries.length;
    if (recall < input.minRecallThreshold) {
      return ok({ recall, swapped: false });
    }
    this.#activeIndexes.set(input.collectionId, shadow.chunksByTenant);
    this.#collections.set(input.collectionId, {
      ...spec,
      embeddingProfile: shadow.newProfile,
      embeddingSnapshotId: shadow.newSnapshotId,
    });
    this.#shadowIndexes.delete(input.collectionId);
    return ok({ recall, swapped: true });
  }

  revokePrincipalAclCache(tenantId: string, userId: string): void {
    this.#aclCache.delete(`${tenantId}:${userId}`);
  }

  async retrieve(
    query: RagQuery,
    callerPrincipal: CallerPrincipal,
  ): Promise<readonly CitedChunk[]> {
    const spec = this.#collections.get(query.collectionId);
    const tenantIndex = this.#activeIndexes.get(query.collectionId);
    if (spec === undefined || tenantIndex === undefined) {
      return [];
    }

    const cacheKey = `${callerPrincipal.tenantId}:${callerPrincipal.userId}`;
    const ttlMs = Math.min(
      spec.aclCacheTtlMs ?? HybridRagEngine.MAX_ACL_CACHE_TTL_MS,
      HybridRagEngine.MAX_ACL_CACHE_TTL_MS,
    );
    const cached = this.#aclCache.get(cacheKey);
    const nowMs = this.#clock.nowMs();
    const effectivePrincipal =
      cached !== undefined && nowMs - cached.cachedAtMs <= ttlMs
        ? cached.principal
        : callerPrincipal;
    this.#aclCache.set(cacheKey, { principal: callerPrincipal, cachedAtMs: nowMs });

    const results = await this.#queryFromTenantMap(tenantIndex, spec, query, effectivePrincipal);
    return results;
  }

  buildAgenticRagTools(collectionId: string): readonly ToolDescriptor[] {
    return [
      {
        id: `rag_search_${collectionId}`,
        version: "1.0.0",
        source: "rag",
        description: `Hybrid semantic+BM25 ACL-enforced search across RAG collection "${collectionId}".`,
        inputSchema: {
          type: "object",
          required: ["queryText"],
          properties: { queryText: { type: "string" }, topK: { type: "number" } },
        },
        sideEffectClass: "read",
        idempotencyRequired: false,
        timeoutMs: 10_000,
      },
      {
        id: `rag_fetch_document_${collectionId}`,
        version: "1.0.0",
        source: "rag",
        description: `Fetch full ACL-authorized chunks for a document in "${collectionId}".`,
        inputSchema: {
          type: "object",
          required: ["documentId"],
          properties: { documentId: { type: "string" } },
        },
        sideEffectClass: "read",
        idempotencyRequired: false,
        timeoutMs: 10_000,
      },
    ];
  }

  async #queryFromTenantMap(
    tenantIndex: Map<string, StoredRagChunk[]>,
    spec: RagCollectionSpec,
    query: RagQuery,
    principal: CallerPrincipal,
  ): Promise<readonly CitedChunk[]> {
    const tenantChunks = tenantIndex.get(principal.tenantId);
    if (tenantChunks === undefined || tenantChunks.length === 0) {
      return [];
    }

    const authorized = tenantChunks.filter((chunk) => {
      if (spec.enforceDocumentAcl && !HybridRagEngine.#isAuthorized(chunk, principal)) {
        return false;
      }
      if (query.metadataFilters !== undefined) {
        for (const [k, v] of Object.entries(query.metadataFilters)) {
          if (chunk.metadata[k] !== v) {
            return false;
          }
        }
      }
      return true;
    });

    if (authorized.length === 0) {
      return [];
    }

    const queryVec =
      query.queryVector ??
      (await this.#embedder(spec.embeddingProfile, [query.queryText]))[0] ??
      [];
    const queryTerms = HybridRagEngine.#tokenizeFreqs(query.queryText);

    const denseRanked = authorized
      .map((chunk) => ({ chunk, score: HybridRagEngine.#cosineSimilarity(queryVec, chunk.vector) }))
      .toSorted((a, b) => b.score - a.score);

    const bm25Ranked = authorized
      .map((chunk) => ({ chunk, score: HybridRagEngine.#bm25Score(queryTerms, chunk.termFreqs) }))
      .toSorted((a, b) => b.score - a.score);

    const rrfScores = new Map<string, { readonly chunk: StoredRagChunk; score: number }>();
    const rrfK = 60;
    for (let rank = 0; rank < denseRanked.length; rank += 1) {
      const item = denseRanked[rank];
      if (item === undefined) {
        continue;
      }
      const prev = rrfScores.get(item.chunk.chunkId);
      const add = 1 / (rrfK + rank + 1);
      rrfScores.set(item.chunk.chunkId, { chunk: item.chunk, score: (prev?.score ?? 0) + add });
    }
    for (let rank = 0; rank < bm25Ranked.length; rank += 1) {
      const item = bm25Ranked[rank];
      if (item === undefined) {
        continue;
      }
      const prev = rrfScores.get(item.chunk.chunkId);
      const add = item.score > 0 ? 1 / (rrfK + rank + 1) : 0;
      rrfScores.set(item.chunk.chunkId, { chunk: item.chunk, score: (prev?.score ?? 0) + add });
    }

    if (query.enableGraphTraversal === true) {
      const seedEntities = new Set<string>();
      for (const top of [...rrfScores.values()].toSorted((a, b) => b.score - a.score).slice(0, 3)) {
        for (const entity of top.chunk.entities) {
          seedEntities.add(entity);
        }
      }
      if (seedEntities.size > 0) {
        for (const chunk of authorized) {
          if (chunk.entities.some((entity) => seedEntities.has(entity))) {
            const prev = rrfScores.get(chunk.chunkId);
            if (prev !== undefined) {
              prev.score += 0.005;
            }
          }
        }
      }
    }

    const topK = query.topK ?? 10;
    let cited = [...rrfScores.values()]
      .toSorted((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((entry) => HybridRagEngine.#toCitedChunk(entry.chunk, entry.score));

    if (this.#reranker !== undefined && cited.length > 0) {
      cited = [...(await this.#reranker(query.queryText, cited))];
    }
    if (query.rerankTopN !== undefined && query.rerankTopN > 0) {
      cited = cited.slice(0, query.rerankTopN);
    }
    return cited;
  }

  static #isAuthorized(chunk: StoredRagChunk, principal: CallerPrincipal): boolean {
    if (chunk.acl.tenantId !== principal.tenantId) {
      return false;
    }
    if (chunk.acl.isPublicWithinTenant === true) {
      return true;
    }
    if (chunk.allowedUsersSet.has(principal.userId)) {
      return true;
    }
    for (const group of principal.groups) {
      if (chunk.allowedGroupsSet.has(group)) {
        return true;
      }
    }
    for (const role of principal.roles) {
      if (chunk.allowedRolesSet.has(role)) {
        return true;
      }
    }
    return false;
  }

  static #toCitedChunk(chunk: StoredRagChunk, score: number): CitedChunk {
    return {
      chunkId: chunk.chunkId,
      collectionId: chunk.collectionId,
      documentId: chunk.documentId,
      ...(chunk.parentChunkId !== undefined ? { parentChunkId: chunk.parentChunkId } : {}),
      content: chunk.content,
      score: Number(score.toFixed(6)),
      sourceUri: chunk.sourceUri,
      offset: chunk.offset,
      timestamp: chunk.timestamp,
      metadata: chunk.metadata,
    };
  }

  static #tokenizeFreqs(text: string): ReadonlyMap<string, number> {
    const freqs = new Map<string, number>();
    const tokens = text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 1);
    for (const token of tokens) {
      freqs.set(token, (freqs.get(token) ?? 0) + 1);
    }
    return freqs;
  }

  static #bm25Score(
    queryTerms: ReadonlyMap<string, number>,
    docTerms: ReadonlyMap<string, number>,
  ): number {
    let score = 0;
    const k1 = 1.5;
    for (const [term, qFreq] of queryTerms.entries()) {
      const tf = docTerms.get(term) ?? 0;
      if (tf > 0) {
        score += qFreq * ((tf * (k1 + 1)) / (tf + k1));
      }
    }
    return score;
  }

  static #cosineSimilarity(a: readonly number[], b: readonly number[]): number {
    const len = Math.min(a.length, b.length);
    if (len === 0) {
      return 0;
    }
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let idx = 0; idx < len; idx += 1) {
      const va = a[idx] ?? 0;
      const vb = b[idx] ?? 0;
      dot += va * vb;
      magA += va * va;
      magB += vb * vb;
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
  }

  static async #defaultEmbedder(
    _profile: string,
    texts: readonly string[],
  ): Promise<ReadonlyArray<readonly number[]>> {
    await Promise.resolve();
    return texts.map((text) => {
      const dims = 16;
      const vec: number[] = Array.from({ length: dims }, () => 0);
      const tokens = text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 0);
      for (const token of tokens) {
        const hash = createHash("sha256").update(token).digest();
        for (let dim = 0; dim < dims; dim += 1) {
          vec[dim] = (vec[dim] ?? 0) + ((hash[dim] ?? 0) / 127.5 - 1);
        }
      }
      const norm = Math.hypot(...vec);
      return norm === 0 ? vec : vec.map((val) => val / norm);
    });
  }
}
