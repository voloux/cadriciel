/* oxlint-disable import/no-nodejs-modules, no-console */
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { argv, env, execPath, exit } from "node:process";
import { fileURLToPath } from "node:url";

export class AffectedTestRunner {
  readonly #repoRoot: string;

  constructor(repoRoot: string = resolve(fileURLToPath(new URL("../..", import.meta.url)))) {
    this.#repoRoot = repoRoot;
  }

  runPlan(plan: {
    readonly skippedForDraft?: boolean;
    readonly projects?: ReadonlyArray<{
      readonly projectDir: string;
      readonly projectName: string;
      readonly elementTests?: readonly string[];
      readonly systemTests?: readonly string[];
      readonly allTests: readonly string[];
    }>;
  }): number {
    if (plan.skippedForDraft === true) {
      console.log("Draft pull request detected: skipping test suites.");
      this.#appendSummary("### Test Suites\n\nSkipped on draft pull request.\n");
      return 0;
    }

    const projects = plan.projects ?? [];
    if (projects.length === 0) {
      console.log("No affected element or system tests to execute.");
      this.#appendSummary("### Test Suites\n\nNo affected tests required for this change.\n");
      return 0;
    }

    const summaryRows: string[] = [];
    for (const entry of projects) {
      const orderedFiles = [
        ...new Set([
          ...(entry.elementTests ?? []),
          ...(entry.systemTests ?? []),
          ...entry.allTests,
        ]),
      ];
      if (orderedFiles.length === 0) {
        continue;
      }

      console.log(
        `\nRunning ${String(orderedFiles.length)} affected test file(s) in ${entry.projectName} (${entry.projectDir})...`,
      );
      const cwd = join(this.#repoRoot, entry.projectDir);
      const childEnv = { ...env };
      delete childEnv["NODE_TEST_CONTEXT"];
      let failedFile: string | null = null;
      let failureStatus = 1;

      for (const file of orderedFiles) {
        const result = spawnSync(execPath, ["--test", file], {
          cwd,
          stdio: "inherit",
          env: childEnv,
        });
        const filePassed = result.status === 0 && result.signal === null;
        if (!filePassed) {
          failedFile = file;
          failureStatus = result.status ?? 1;
          break;
        }
      }

      summaryRows.push(
        `| \`${entry.projectName}\` | ${String(entry.elementTests?.length ?? 0)} | ${String(entry.systemTests?.length ?? 0)} | ${failedFile === null ? "Passed" : "Failed"} |`,
      );

      if (failedFile !== null) {
        this.#writeSummaryTable(summaryRows);
        console.error(
          `::error::Test file failed in ${entry.projectName}: ${failedFile}. Stopping pipeline immediately.`,
        );
        return failureStatus;
      }
    }

    this.#writeSummaryTable(summaryRows);
    return 0;
  }

  #writeSummaryTable(rows: readonly string[]): void {
    if (rows.length === 0) {
      return;
    }
    this.#appendSummary(
      `### Affected Test Suites\n\n| Project | Scoped Element Tests | Wider System Tests | Status |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n`,
    );
  }

  #appendSummary(markdown: string): void {
    const summaryPath = env["GITHUB_STEP_SUMMARY"];
    if (summaryPath !== undefined && summaryPath.length > 0) {
      appendFileSync(summaryPath, markdown, "utf8");
    }
  }

  static parseCliArgs(rawArgs: readonly string[]): {
    readonly planFile: string;
    readonly planJson: string;
  } {
    let planFile = "";
    let planJson = env["TEST_PLAN_JSON"] ?? "";
    for (let index = 0; index < rawArgs.length; index += 1) {
      const flag = rawArgs[index];
      const next = rawArgs[index + 1] ?? "";
      if (flag === "--plan-file") {
        planFile = next;
        index += 1;
      } else if (flag === "--plan-json") {
        planJson = next;
        index += 1;
      }
    }
    return { planFile, planJson };
  }

  static main(rawArgs: readonly string[] = argv.slice(2)): number {
    const cli = AffectedTestRunner.parseCliArgs(rawArgs);
    const raw = cli.planFile.length > 0 ? readFileSync(cli.planFile, "utf8") : cli.planJson;
    if (raw.length === 0) {
      console.error("Missing --plan-file or TEST_PLAN_JSON.");
      return 1;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      console.error("Invalid test plan JSON.");
      return 1;
    }
    const skippedVal: unknown = Reflect.get(parsed, "skippedForDraft");
    const rawProjects: unknown = Reflect.get(parsed, "projects");
    const projects: Array<{
      readonly projectDir: string;
      readonly projectName: string;
      readonly elementTests: readonly string[];
      readonly systemTests: readonly string[];
      readonly allTests: readonly string[];
    }> = [];
    if (Array.isArray(rawProjects)) {
      for (const item of rawProjects) {
        if (typeof item === "object" && item !== null) {
          const dirVal: unknown = Reflect.get(item, "projectDir");
          const nameVal: unknown = Reflect.get(item, "projectName");
          const allVal: unknown = Reflect.get(item, "allTests");
          const elemVal: unknown = Reflect.get(item, "elementTests");
          const sysVal: unknown = Reflect.get(item, "systemTests");
          if (typeof dirVal === "string" && typeof nameVal === "string" && Array.isArray(allVal)) {
            projects.push({
              projectDir: dirVal,
              projectName: nameVal,
              elementTests: Array.isArray(elemVal)
                ? elemVal.filter((entry): entry is string => typeof entry === "string")
                : [],
              systemTests: Array.isArray(sysVal)
                ? sysVal.filter((entry): entry is string => typeof entry === "string")
                : [],
              allTests: allVal.filter((entry): entry is string => typeof entry === "string"),
            });
          }
        }
      }
    }
    const runner = new AffectedTestRunner();
    return runner.runPlan({ skippedForDraft: skippedVal === true, projects });
  }
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  exit(AffectedTestRunner.main());
}
