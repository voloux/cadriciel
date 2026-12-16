import type { ConfigValidationIssue } from "@voloux/ui/config";

export interface BuilderImportStatus {
  readonly kind: "success" | "error";
  readonly message: string;
  readonly issues?: readonly ConfigValidationIssue[] | undefined;
}
