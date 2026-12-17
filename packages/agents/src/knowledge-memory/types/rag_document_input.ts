import type { DocumentAcl } from "./document_acl.js";

export interface RagDocumentInput {
  readonly documentId: string;
  readonly sourceUri: string;
  readonly content: string;
  readonly mimeType: "text/plain" | "text/markdown" | "application/pdf" | "text/csv" | "code";
  readonly acl: DocumentAcl;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
  readonly entities?: readonly string[];
  readonly pageNumber?: number;
  readonly chunkSizeChars?: number;
  readonly chunkOverlapChars?: number;
}
