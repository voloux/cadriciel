export interface SchemaDiffIssue {
  readonly severity: "breaking" | "non-breaking";
  readonly path: string;
  readonly code: string;
  readonly message: string;
}
