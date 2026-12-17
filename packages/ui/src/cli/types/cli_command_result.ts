import type { ConfigValidationIssue } from "@voloux/ui/config";
import type { ContrastAuditEntry, SeedColorAdjustment } from "@voloux/ui/tokens";

export interface CliCommandResult {
  readonly exitCode: number;
  readonly command?: string | undefined;
  readonly showUsage?: boolean | undefined;
  readonly message?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly configPath?: string | undefined;
  readonly validationIssues?: readonly ConfigValidationIssue[] | undefined;
  readonly contrastFailures?: readonly ContrastAuditEntry[] | undefined;
  readonly seedAdjustments?: readonly SeedColorAdjustment[] | undefined;
}
