import { resolve } from "node:path";

import { PqcRuntimeInspector } from "../../crypto/index.js";
import {
  ArchitectureBoundaryAuditor,
  NativeEscapeHatchAuditor,
} from "../../infrastructure/index.js";

import type { CliResult } from "../types/cli_result.js";

export class ServerCliRunner {
  static async run(args: readonly string[]): Promise<CliResult> {
    const [command, subcommand, targetArg] = args;
    if (command === undefined || command === "help" || command === "--help") {
      return {
        exitCode: 0,
        stdout: [
          "voloux-server CLI",
          "Usage:",
          "  voloux-server audit boundaries [srcDir]",
          "  voloux-server audit native [srcDir]",
          "  voloux-server audit runtime",
        ].join("\n"),
        stderr: "",
      };
    }

    if (command === "audit" && subcommand === "runtime") {
      const report = PqcRuntimeInspector.inspect();
      return { exitCode: 0, stdout: JSON.stringify(report, null, 2), stderr: "" };
    }

    if (command === "audit" && subcommand === "boundaries") {
      const target = resolve(targetArg ?? "src");
      const report = await ArchitectureBoundaryAuditor.auditSrcDirectory(target);
      return {
        exitCode: report.passed ? 0 : 1,
        stdout: JSON.stringify(report, null, 2),
        stderr: report.passed ? "" : "Architectural boundary violations detected.",
      };
    }

    if (command === "audit" && subcommand === "native") {
      const target = resolve(targetArg ?? "src");
      const report = await NativeEscapeHatchAuditor.scanDirectory(target);
      return { exitCode: 0, stdout: JSON.stringify(report, null, 2), stderr: "" };
    }

    return {
      exitCode: 2,
      stdout: "",
      stderr: `Unknown command: ${args.join(" ")}. Run "voloux-server help" for usage.`,
    };
  }
}
