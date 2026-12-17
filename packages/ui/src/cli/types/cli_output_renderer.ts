import type { ConfigValidationIssue } from "@voloux/ui/config";
import type { ContrastAuditEntry, SeedColorAdjustment } from "@voloux/ui/tokens";

import type { CliCommandResult } from "./cli_command_result.js";

export interface CliOutputRenderer {
  readonly render: (result: CliCommandResult) => string;
  readonly renderUsage: () => string;
  readonly renderValidationIssues: (
    configPath: string,
    issues: readonly ConfigValidationIssue[],
  ) => string;
  readonly renderContrastFailures: (failures: readonly ContrastAuditEntry[]) => readonly string[];
  readonly renderSeedAdjustments: (
    adjustments: readonly SeedColorAdjustment[],
  ) => readonly string[];
}
