import type { CliUsageRenderer } from "../types/cli_usage_renderer.js";

export class CliUsageView implements CliUsageRenderer {
  render(): string {
    return `Usage: voloux-quality <command> [args...]

Commands:
  check [--type-check] [paths...]   Run oxfmt --check and oxlint (fails if either reports issues)
  fix [paths...]                    Run oxlint --fix followed by oxfmt --write
  lint [args...]                    Forward arguments directly to oxlint
  format [args...]                  Forward arguments directly to oxfmt
  --version, -v                     Show the installed @voloux/quality version
  --help, -h                        Show this help message`;
  }
}
