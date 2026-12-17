import type { DocumentAcl } from "./document_acl.js";

export interface StoredRagChunk {
  readonly chunkId: string;
  readonly collectionId: string;
  readonly documentId: string;
  readonly documentHash: string;
  readonly parentChunkId?: string;
  readonly content: string;
  readonly lowerContent: string;
  readonly termFreqs: ReadonlyMap<string, number>;
  readonly vector: readonly number[];
  readonly sourceUri: string;
  readonly offset: string;
  readonly timestamp: string;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
  readonly entities: readonly string[];
  readonly acl: DocumentAcl;
  readonly allowedUsersSet: ReadonlySet<string>;
  readonly allowedGroupsSet: ReadonlySet<string>;
  readonly allowedRolesSet: ReadonlySet<string>;
}
