/* oxlint-disable import/no-nodejs-modules, no-console */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { argv, exit } from "node:process";
import { fileURLToPath } from "node:url";

export class ChangeDetector {
  static readonly #zeroSha = "0000000000000000000000000000000000000000";
  /** The next step gets the list in an environment variable, and Linux refuses one over 128 KB. */
  static readonly #maxChangedFilesBytes = 120_000;
  static readonly #workspaceRoots: readonly string[] = ["packages", "apps", "internal"];
  static readonly #rootConfigFiles = new Set([
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "turbo.json",
    "oxlint.config.ts",
    "oxfmt.config.ts",
  ]);
  static readonly #rootConfigPrefixes: readonly string[] = [".github/workflows/", "scripts/ci/"];
  static readonly #lintableFileRe = /\.(?:[cm]?[jt]sx?)$/;

  readonly #repoRoot: string;

  constructor(repoRoot: string = resolve(fileURLToPath(new URL("../..", import.meta.url)))) {
    this.#repoRoot = repoRoot;
  }

  discoverWorkspaceProjects(): ReadonlyArray<{
    readonly dir: string;
    readonly group: string;
    readonly name: string;
    readonly version: string;
    readonly isPrivate: boolean;
    readonly internalDeps: readonly string[];
  }> {
    const projects: Array<{
      readonly dir: string;
      readonly group: string;
      readonly name: string;
      readonly version: string;
      readonly isPrivate: boolean;
      readonly internalDeps: readonly string[];
    }> = [];

    for (const group of ChangeDetector.#workspaceRoots) {
      const groupPath = join(this.#repoRoot, group);
      if (!existsSync(groupPath)) {
        continue;
      }
      const entries = readdirSync(groupPath, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .toSorted((left, right) => left.name.localeCompare(right.name));

      for (const entry of entries) {
        const dir = posix.join(group, entry.name);
        const manifestPath = join(this.#repoRoot, dir, "package.json");
        if (!existsSync(manifestPath)) {
          continue;
        }
        const parsed: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
        if (typeof parsed !== "object" || parsed === null) {
          continue;
        }
        const rawName: unknown = Reflect.get(parsed, "name");
        const rawVersion: unknown = Reflect.get(parsed, "version");
        const rawPrivate: unknown = Reflect.get(parsed, "private");
        const depFields = ["dependencies", "devDependencies", "peerDependencies"];
        const internalDepSet = new Set<string>();
        for (const field of depFields) {
          const section: unknown = Reflect.get(parsed, field);
          if (typeof section === "object" && section !== null) {
            for (const depName of Object.keys(section)) {
              if (depName.startsWith("@voloux/")) {
                internalDepSet.add(depName);
              }
            }
          }
        }
        projects.push({
          dir,
          group,
          name: typeof rawName === "string" ? rawName : dir,
          version: typeof rawVersion === "string" ? rawVersion : "0.0.0",
          isPrivate: rawPrivate === true,
          internalDeps: [...internalDepSet].toSorted(),
        });
      }
    }
    return projects;
  }

  readChangedFiles(
    baseSha: string,
    headSha: string,
    useMergeBase = false,
  ): ReadonlyArray<{ readonly status: string; readonly path: string }> | null {
    if (baseSha.length === 0 || baseSha === ChangeDetector.#zeroSha || headSha.length === 0) {
      return null;
    }
    const ranges = useMergeBase
      ? [`${baseSha}...${headSha}`, `${baseSha}..${headSha}`]
      : [`${baseSha}..${headSha}`];
    for (const range of ranges) {
      try {
        const raw = execFileSync("git", ["diff", "--name-status", "--no-renames", range], {
          cwd: this.#repoRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
        return raw
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
          .map((line) => {
            const [rawStatus, ...rest] = line.split("\t");
            const filePath = rest.join("\t").replaceAll("\\", "/");
            return { status: (rawStatus ?? "M").charAt(0), path: filePath };
          })
          .filter((entry) => entry.path.length > 0);
      } catch {
        continue;
      }
    }
    return null;
  }

  detect(options: {
    readonly eventName?: string;
    readonly baseSha?: string;
    readonly headSha?: string;
    readonly isDraft?: boolean;
    readonly changedFiles?: ReadonlyArray<{
      readonly status: string;
      readonly path: string;
    }> | null;
  }): {
    readonly eventName: string;
    readonly isMain: boolean;
    readonly isDraft: boolean;
    readonly diffUnavailable: boolean;
    readonly rootConfigChanged: boolean;
    readonly runAllBuilds: boolean;
    readonly runAllQuality: boolean;
    readonly qualityTargets: readonly string[];
    readonly formatTargets: readonly string[];
    readonly lintTargets: readonly string[];
    readonly qualityBuildFilters: readonly string[];
    readonly buildFilters: readonly string[];
    readonly changedProjects: ReadonlyArray<{
      readonly dir: string;
      readonly name: string;
      readonly version: string;
      readonly isPrivate: boolean;
    }>;
    readonly changedPublishable: ReadonlyArray<{
      readonly dir: string;
      readonly name: string;
      readonly version: string;
    }>;
    readonly changedFiles: ReadonlyArray<{ readonly status: string; readonly path: string }>;
  } {
    const eventName = options.eventName ?? "pull_request";
    const isMain = eventName === "push" || eventName === "workflow_dispatch";
    const isDraft = eventName === "pull_request" && options.isDraft === true;
    const projects = this.discoverWorkspaceProjects();
    const changedFiles =
      options.changedFiles !== undefined
        ? options.changedFiles
        : this.readChangedFiles(
            options.baseSha ?? "",
            options.headSha ?? "HEAD",
            eventName === "pull_request",
          );

    const diffUnavailable = changedFiles === null;
    const effectiveChangedFiles = changedFiles ?? [];

    let rootConfigChanged = diffUnavailable || eventName === "workflow_dispatch";
    const changedProjectDirs = new Set<string>();
    const changedRootNonConfigFiles: string[] = [];

    for (const entry of effectiveChangedFiles) {
      const matchedProject = projects.find(
        (project) => entry.path === project.dir || entry.path.startsWith(`${project.dir}/`),
      );
      if (matchedProject !== undefined) {
        changedProjectDirs.add(matchedProject.dir);
        continue;
      }
      if (
        ChangeDetector.#rootConfigFiles.has(entry.path) ||
        ChangeDetector.#rootConfigPrefixes.some((prefix) => entry.path.startsWith(prefix))
      ) {
        rootConfigChanged = true;
      } else if (existsSync(join(this.#repoRoot, entry.path))) {
        changedRootNonConfigFiles.push(entry.path);
      }
    }

    const changedProjects = projects.filter((project) => changedProjectDirs.has(project.dir));
    const qualityPackageChanged = changedProjects.some(
      (project) => project.name === "@voloux/quality",
    );
    const runAllBuilds = isMain || rootConfigChanged || qualityPackageChanged;
    const runAllQuality = isMain || rootConfigChanged || qualityPackageChanged;

    const qualityTargets = this.#resolveQualityTargets(
      runAllQuality,
      changedProjects,
      changedRootNonConfigFiles,
    );
    const formatTargets = this.#resolveFormatTargets(
      runAllQuality,
      changedProjects,
      changedRootNonConfigFiles,
    );
    const lintTargets = this.#resolveLintTargets(
      runAllQuality,
      changedProjects,
      changedRootNonConfigFiles,
    );
    const buildFilters = this.#resolveBuildFilters(runAllBuilds, changedProjects);
    const qualityBuildFilters = this.#resolveQualityBuildFilters(runAllQuality, changedProjects);
    const changedPublishable = changedProjects
      .filter((project) => project.group === "packages" && !project.isPrivate)
      .map((project) => ({ dir: project.dir, name: project.name, version: project.version }));

    return {
      eventName,
      isMain,
      isDraft,
      diffUnavailable,
      rootConfigChanged,
      runAllBuilds,
      runAllQuality,
      qualityTargets,
      formatTargets,
      lintTargets,
      qualityBuildFilters,
      buildFilters,
      changedProjects: changedProjects.map((project) => ({
        dir: project.dir,
        name: project.name,
        version: project.version,
        isPrivate: project.isPrivate,
      })),
      changedPublishable,
      changedFiles: effectiveChangedFiles,
    };
  }

  #resolveQualityTargets(
    runAllQuality: boolean,
    changedProjects: ReadonlyArray<{ readonly dir: string }>,
    changedRootNonConfigFiles: readonly string[],
  ): readonly string[] {
    if (runAllQuality) {
      return ["."];
    }
    if (changedProjects.length > 0) {
      return changedProjects.map((project) => project.dir);
    }
    return changedRootNonConfigFiles;
  }

  #resolveFormatTargets(
    runAllQuality: boolean,
    changedProjects: ReadonlyArray<{ readonly dir: string }>,
    changedRootNonConfigFiles: readonly string[],
  ): readonly string[] {
    if (runAllQuality) {
      return ["."];
    }
    return [
      ...new Set([...changedProjects.map((project) => project.dir), ...changedRootNonConfigFiles]),
    ];
  }

  #resolveLintTargets(
    runAllQuality: boolean,
    changedProjects: ReadonlyArray<{ readonly dir: string }>,
    changedRootNonConfigFiles: readonly string[],
  ): readonly string[] {
    if (runAllQuality) {
      return ["."];
    }
    const lintableRootFiles = changedRootNonConfigFiles.filter((filePath) =>
      ChangeDetector.#lintableFileRe.test(filePath),
    );
    return [...new Set([...changedProjects.map((project) => project.dir), ...lintableRootFiles])];
  }

  #resolveBuildFilters(
    runAllBuilds: boolean,
    changedProjects: ReadonlyArray<{ readonly name: string }>,
  ): readonly string[] {
    if (runAllBuilds) {
      return [];
    }
    return changedProjects.map((project) => `--filter=${project.name}...`);
  }

  #resolveQualityBuildFilters(
    runAllQuality: boolean,
    changedProjects: ReadonlyArray<{ readonly group: string; readonly name: string }>,
  ): readonly string[] {
    if (runAllQuality) {
      return ["--filter=./packages/*", "--filter=./internal/*"];
    }
    const filters = new Set<string>(["--filter=@voloux/quality"]);
    for (const project of changedProjects) {
      if (project.group === "apps") {
        filters.add(`--filter=${project.name}^...`);
      } else {
        filters.add(`--filter=${project.name}...`);
      }
    }
    return [...filters];
  }

  static parseCliArgs(rawArgs: readonly string[]): {
    readonly eventName: string;
    readonly baseSha: string;
    readonly headSha: string;
    readonly isDraft: boolean;
    readonly githubOutput: string;
  } {
    let eventName = "pull_request";
    let baseSha = "";
    let headSha = "HEAD";
    let isDraft = false;
    let githubOutput = "";

    for (let index = 0; index < rawArgs.length; index += 1) {
      const flag = rawArgs[index];
      const next = rawArgs[index + 1] ?? "";
      if (flag === "--event") {
        eventName = next;
        index += 1;
      } else if (flag === "--base") {
        baseSha = next;
        index += 1;
      } else if (flag === "--head") {
        headSha = next;
        index += 1;
      } else if (flag === "--draft") {
        isDraft = next === "true";
        index += 1;
      } else if (flag === "--github-output") {
        githubOutput = next;
        index += 1;
      }
    }
    return { eventName, baseSha, headSha, isDraft, githubOutput };
  }

  static writeGithubOutputs(
    outputPath: string,
    result: ReturnType<ChangeDetector["detect"]>,
  ): void {
    if (outputPath.length === 0) {
      return;
    }
    const scriptsCiChanged = result.changedFiles.some((entry) =>
      entry.path.startsWith("scripts/ci/"),
    );
    // Without the list, all tests are selected.
    const changedFilesJson = JSON.stringify(result.changedFiles);
    const isListTooLong =
      new TextEncoder().encode(changedFilesJson).length > ChangeDetector.#maxChangedFilesBytes;
    const lines = [
      `is_main=${String(result.isMain)}`,
      `is_draft=${String(result.isDraft)}`,
      `diff_unavailable=${String(result.diffUnavailable || isListTooLong)}`,
      `root_config_changed=${String(result.rootConfigChanged)}`,
      `scripts_ci_changed=${String(scriptsCiChanged)}`,
      `run_all_builds=${String(result.runAllBuilds)}`,
      `run_all_quality=${String(result.runAllQuality)}`,
      `has_quality_targets=${String(result.qualityTargets.length > 0)}`,
      `has_format_targets=${String(result.formatTargets.length > 0)}`,
      `has_lint_targets=${String(result.lintTargets.length > 0)}`,
      `has_build_targets=${String(result.runAllBuilds || result.buildFilters.length > 0)}`,
      `has_publishable_changes=${String(result.changedPublishable.length > 0)}`,
      `quality_targets=${result.qualityTargets.join(" ")}`,
      `format_targets_json=${JSON.stringify(result.formatTargets)}`,
      `lint_targets_json=${JSON.stringify(result.lintTargets)}`,
      `quality_build_filters=${result.qualityBuildFilters.join(" ")}`,
      `quality_build_filters_json=${JSON.stringify(result.qualityBuildFilters)}`,
      `build_filters=${result.buildFilters.join(" ")}`,
      `build_filters_json=${JSON.stringify(result.buildFilters)}`,
      `changed_projects_json=${JSON.stringify(result.changedProjects)}`,
      `changed_publishable_json=${JSON.stringify(result.changedPublishable)}`,
      `changed_files_json=${isListTooLong ? "[]" : changedFilesJson}`,
    ];
    appendFileSync(outputPath, `${lines.join("\n")}\n`, "utf8");
  }

  static main(rawArgs: readonly string[] = argv.slice(2)): number {
    const cli = ChangeDetector.parseCliArgs(rawArgs);
    const detector = new ChangeDetector();
    const result = detector.detect(cli);
    ChangeDetector.writeGithubOutputs(cli.githubOutput, result);
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  exit(ChangeDetector.main());
}
