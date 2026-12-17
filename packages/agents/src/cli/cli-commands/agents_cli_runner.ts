import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { SkillPackageParser } from "../../capabilities/index.js";
import { runAllVerificationSuites } from "../../conformance/index.js";
import { AgentSpecValidator } from "../../control-plane/index.js";
import { PlaneBoundaryAuditor } from "../auditors/plane_boundary_auditor.js";

import type { CliResult } from "../types/cli_result.js";

export class AgentsCliRunner {
  static async run(args: readonly string[]): Promise<CliResult> {
    const [command, subcommand, targetArg] = args;
    if (command === undefined || command === "help" || command === "--help") {
      return {
        exitCode: 0,
        stdout: [
          "voloux-agents CLI (SPEC-AGP-001 v1.0.0)",
          "Usage:",
          "  voloux-agents lint <specPath> [dev|staging|prod]",
          "  voloux-agents schema",
          "  voloux-agents skill inspect <skillDir>",
          "  voloux-agents verify",
          "  voloux-agents audit boundaries [srcDir]",
        ].join("\n"),
        stderr: "",
      };
    }

    if (command === "schema") {
      return {
        exitCode: 0,
        stdout: JSON.stringify(AgentSpecValidator.exportJsonSchema(), null, 2),
        stderr: "",
      };
    }

    if (command === "lint") {
      if (subcommand === undefined) {
        return { exitCode: 2, stdout: "", stderr: "Missing <specPath> argument for lint." };
      }
      const env =
        targetArg === "dev" || targetArg === "staging" || targetArg === "prod" ? targetArg : "prod";
      const filePath = resolve(subcommand);
      try {
        const raw = await readFile(filePath, "utf8");
        const validated = AgentSpecValidator.parseAndValidate(raw, { environment: env });
        if (!validated.ok) {
          return {
            exitCode: 1,
            stdout: JSON.stringify(validated.error, null, 2),
            stderr: validated.error.message,
          };
        }
        return {
          exitCode: 0,
          stdout: JSON.stringify(
            {
              valid: true,
              name: validated.value.metadata.name,
              version: validated.value.metadata.version,
              archetype: validated.value.spec.archetype,
              environment: env,
            },
            null,
            2,
          ),
          stderr: "",
        };
      } catch (error) {
        return {
          exitCode: 1,
          stdout: "",
          stderr: `Failed to read "${filePath}": ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    if (command === "skill" && subcommand === "inspect") {
      if (targetArg === undefined) {
        return { exitCode: 2, stdout: "", stderr: "Missing <skillDir> argument." };
      }
      const skillFile = join(resolve(targetArg), "SKILL.md");
      try {
        const skillMd = await readFile(skillFile, "utf8");
        const parsed = SkillPackageParser.parseSkillMd({ skillMd });
        if (!parsed.ok) {
          return { exitCode: 1, stdout: "", stderr: parsed.error.message };
        }
        return {
          exitCode: 0,
          stdout: JSON.stringify(
            {
              name: parsed.value.name,
              description: parsed.value.description,
              allowedTools: parsed.value.allowedTools,
              estimatedBodyTokens: parsed.value.estimatedBodyTokens,
              digestSha256: parsed.value.digestSha256,
            },
            null,
            2,
          ),
          stderr: "",
        };
      } catch (error) {
        return {
          exitCode: 1,
          stdout: "",
          stderr: `Failed to read "${skillFile}": ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    if (command === "verify") {
      const report = await runAllVerificationSuites();
      return {
        exitCode: report.passed ? 0 : 1,
        stdout: JSON.stringify(report, null, 2),
        stderr: report.passed ? "" : "One or more SPEC-AGP-001 verification gates failed.",
      };
    }

    if (command === "audit" && subcommand === "boundaries") {
      const target = resolve(targetArg ?? "src");
      const report = await PlaneBoundaryAuditor.auditSrcDirectory(target);
      return {
        exitCode: report.passed ? 0 : 1,
        stdout: JSON.stringify(report, null, 2),
        stderr: report.passed ? "" : "Inter-plane architectural boundary violations detected.",
      };
    }

    return {
      exitCode: 2,
      stdout: "",
      stderr: `Unknown command: ${args.join(" ")}. Run "voloux-agents help" for usage.`,
    };
  }
}
