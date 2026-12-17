import { BaseView } from "../../core/mvc/views/base_view.js";

import type { ConfigValidationIssue } from "@voloux/ui/config";
import type { ContrastAuditEntry, SeedColorAdjustment } from "@voloux/ui/tokens";

import type { CliCommandResult } from "../types/cli_command_result.js";
import type { CliOutputRenderer } from "../types/cli_output_renderer.js";

/**
 * Formats CLI usage text, configuration validation issues, contrast audit summaries, and
 * success/error messages from structured `CliCommandResult` payloads.
 */
export class CliOutputView extends BaseView<CliCommandResult, string> implements CliOutputRenderer {
  static readonly USAGE = [
    "Usage: voloux-ui <command> [options]",
    "",
    "  init [--preset <name>] [--out <path>] [--force]   Write a starter voloux.config.json",
    "  validate [path]                                    Validate a configuration file",
    "  compile [path] [--out-dir <dir>] [--tailwind]      Emit CSS, native tokens, and JSON Schema",
    "  audit-contrast [path]                              Audit WCAG and APCA contrast",
  ].join("\n");

  render(result: CliCommandResult): string {
    const sections: string[] = [];

    if (result.showUsage === true) {
      sections.push(this.renderUsage());
    }
    if (result.errorMessage !== undefined) {
      sections.push(result.errorMessage);
    }
    if (result.validationIssues !== undefined && result.validationIssues.length > 0) {
      sections.push(
        this.renderValidationIssues(
          result.configPath ?? "voloux.config.json",
          result.validationIssues,
        ),
      );
    }
    if (result.contrastFailures !== undefined && result.contrastFailures.length > 0) {
      sections.push(...this.renderContrastFailures(result.contrastFailures));
    }
    if (result.seedAdjustments !== undefined && result.seedAdjustments.length > 0) {
      sections.push(...this.renderSeedAdjustments(result.seedAdjustments));
    }
    if (result.message !== undefined) {
      sections.push(result.message);
    }

    return sections.join("\n");
  }

  renderUsage(): string {
    return CliOutputView.USAGE;
  }

  renderValidationIssues(configPath: string, issues: readonly ConfigValidationIssue[]): string {
    const plural = issues.length === 1 ? "" : "s";
    const lines = [`${configPath} has ${issues.length} configuration issue${plural}:`];
    for (const issue of issues) {
      lines.push(`  ${issue.path === "" ? "/" : issue.path}: ${issue.message}`);
    }
    return lines.join("\n");
  }

  renderContrastFailures(failures: readonly ContrastAuditEntry[]): readonly string[] {
    return failures.map(
      (entry) =>
        `FAIL ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
    );
  }

  renderSeedAdjustments(adjustments: readonly SeedColorAdjustment[]): readonly string[] {
    return adjustments.map((adjustment) => {
      const hint =
        adjustment.contrast === "standard"
          ? "Choose a seed with more contrast against black or white to keep it exact."
          : 'Set color.contrast to "standard" to keep it exact if it passes there.';
      return `NOTE ${adjustment.scheme} ${adjustment.tone}: configured ${adjustment.requested} renders as ${adjustment.resolved}, because no readable foreground exists on it under color.contrast "${adjustment.contrast}". ${hint}`;
    });
  }
}
