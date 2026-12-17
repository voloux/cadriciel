import type { SchemaDiffIssue } from "./schema_diff_issue.js";

export interface SchemaDiffReport {
  readonly compatible: boolean;
  readonly recommendedBump: "major" | "minor" | "patch" | "none";
  readonly breaking: readonly SchemaDiffIssue[];
  readonly nonBreaking: readonly SchemaDiffIssue[];
}
