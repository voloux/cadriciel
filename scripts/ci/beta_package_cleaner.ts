/* oxlint-disable import/no-nodejs-modules, no-console */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { argv, env, exit } from "node:process";
import { fileURLToPath } from "node:url";

import { ChangeDetector } from "./change_detector.ts";

export class BetaPackageCleaner {
  static readonly #registryUrl = "https://registry.npmjs.org";
  static readonly #zeroSha = "0000000000000000000000000000000000000000";
  static readonly #maxCommits = 20;

  readonly #repoRoot: string;

  constructor(repoRoot: string = resolve(fileURLToPath(new URL("../..", import.meta.url)))) {
    this.#repoRoot = repoRoot;
  }

  static extractPrNumbersFromText(text: string): readonly number[] {
    const numbers = new Set<number>();
    const patterns = [/\(#(\d+)\)/g, /Merge pull request #(\d+)/g];
    for (const pattern of patterns) {
      let match = pattern.exec(text);
      while (match !== null) {
        const parsed = Number.parseInt(match[1] ?? "", 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          numbers.add(parsed);
        }
        match = pattern.exec(text);
      }
    }
    return [...numbers].toSorted((left, right) => left - right);
  }

  static matchBetaVersionsForPrs(
    versions: readonly string[],
    prNumbers: readonly number[],
  ): readonly string[] {
    const matched: string[] = [];
    for (const version of versions) {
      for (const prNumber of prNumbers) {
        if (version.includes(`-beta.pr${String(prNumber)}.`)) {
          matched.push(version);
          break;
        }
      }
    }
    return matched.toSorted();
  }

  static isUnpublishPolicyRejection(stderrText: string): boolean {
    const lowered = stderrText.toLowerCase();
    return (
      lowered.includes("e405") ||
      lowered.includes("72 hours") ||
      lowered.includes("cannot be unpublished") ||
      lowered.includes("no longer allowed to unpublish")
    );
  }

  async resolveMergedPrNumbers(
    beforeSha: string,
    headSha: string,
    repo: string,
  ): Promise<readonly number[]> {
    const commits = this.#listCommitsInRange(beforeSha, headSha);
    const prNumbers = new Set<number>();

    for (const commit of commits) {
      const subject = this.#readCommitMessage(commit);
      for (const prNum of BetaPackageCleaner.extractPrNumbersFromText(subject)) {
        prNumbers.add(prNum);
      }
    }

    const githubToken = env["GITHUB_TOKEN"] ?? "";
    if (repo.length > 0 && githubToken.length > 0) {
      const prBatches = await Promise.all(
        commits.map(async (commit) => {
          const batch = await this.#fetchAssociatedPrs(repo, commit, githubToken);
          return batch;
        }),
      );
      for (const apiPrs of prBatches) {
        for (const prNum of apiPrs) {
          prNumbers.add(prNum);
        }
      }
    }

    return [...prNumbers].toSorted((left, right) => left - right);
  }

  async run(options: {
    readonly beforeSha?: string;
    readonly headSha?: string;
    readonly repo?: string;
    readonly dryRun?: boolean;
    readonly prNumbers?: readonly number[];
  }): Promise<number> {
    const dryRun = options.dryRun === true;
    const token = (env["NODE_AUTH_TOKEN"] ?? "").trim();
    if (!dryRun && token.length === 0) {
      console.error("::error::NPM_TOKEN secret is not set for beta package cleanup.");
      return 1;
    }

    const prNumbers =
      options.prNumbers ??
      (await this.resolveMergedPrNumbers(
        options.beforeSha ?? "",
        options.headSha ?? "HEAD",
        options.repo ?? "",
      ));

    if (prNumbers.length === 0) {
      console.log("No merged pull requests detected for beta package cleanup.");
      this.#appendSummary("### Beta Package Cleanup\n\nNo merged PR beta packages to clean up.\n");
      return 0;
    }

    const detector = new ChangeDetector(this.#repoRoot);
    const publishable = detector
      .discoverWorkspaceProjects()
      .filter((project) => project.group === "packages" && !project.isPrivate);

    const authTempDir = dryRun ? null : mkdtempSync(join(tmpdir(), "voloux-npm-clean-"));
    const authFile = authTempDir !== null ? join(authTempDir, "clean.npmrc") : null;
    if (authFile !== null) {
      writeFileSync(
        authFile,
        `//registry.npmjs.org/:_authToken=${token}\nregistry=${BetaPackageCleaner.#registryUrl}/\n`,
        { encoding: "utf8", mode: 0o600 },
      );
    }

    const summaryRows: string[] = [];
    try {
      for (const pkg of publishable) {
        const existingTags = this.#fetchDistTags(pkg.name);
        for (const prNumber of prNumbers) {
          const tagName = `beta-pr-${String(prNumber)}`;
          if (existingTags.has(tagName)) {
            const removed = this.#removeDistTag(pkg.name, tagName, dryRun, authFile);
            if (!removed) {
              summaryRows.push(`| \`${pkg.name}\` tag \`${tagName}\` | Failed |`);
              this.#writeSummary(prNumbers, summaryRows);
              return 1;
            }
            summaryRows.push(
              `| \`${pkg.name}\` tag \`${tagName}\` | ${dryRun ? "Dry-run remove tag" : "Removed tag"} |`,
            );
          }
        }

        const versions = this.#fetchPublishedVersions(pkg.name);
        const betaVersions = BetaPackageCleaner.matchBetaVersionsForPrs(versions, prNumbers);

        for (const betaVersion of betaVersions) {
          const outcome = this.#removeOrDeprecateVersion(pkg.name, betaVersion, dryRun, authFile);
          if (outcome === "failed") {
            summaryRows.push(`| \`${pkg.name}@${betaVersion}\` | Failed |`);
            this.#writeSummary(prNumbers, summaryRows);
            return 1;
          }
          summaryRows.push(`| \`${pkg.name}@${betaVersion}\` | ${outcome} |`);
        }
      }
    } finally {
      if (authTempDir !== null) {
        rmSync(authTempDir, { recursive: true, force: true });
      }
    }

    this.#writeSummary(prNumbers, summaryRows);
    return 0;
  }

  #listCommitsInRange(beforeSha: string, headSha: string): readonly string[] {
    if (headSha.length === 0) {
      return [];
    }
    const rangeArgs =
      beforeSha.length > 0 && beforeSha !== BetaPackageCleaner.#zeroSha
        ? [
            "rev-list",
            `--max-count=${String(BetaPackageCleaner.#maxCommits)}`,
            `${beforeSha}..${headSha}`,
          ]
        : ["rev-list", "--max-count=1", headSha];
    try {
      const output = execFileSync("git", rangeArgs, {
        cwd: this.#repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return output
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    } catch {
      return [];
    }
  }

  #readCommitMessage(commitSha: string): string {
    try {
      return execFileSync("git", ["show", "-s", "--format=%s%n%b", commitSha], {
        cwd: this.#repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      return "";
    }
  }

  async #fetchAssociatedPrs(
    repo: string,
    commitSha: string,
    githubToken: string,
  ): Promise<readonly number[]> {
    try {
      const response = await fetch(
        `https://api.github.com/repos/${repo}/commits/${commitSha}/pulls`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${githubToken}`,
            "User-Agent": "voloux-ci-beta-cleaner",
          },
        },
      );
      if (!response.ok) {
        return [];
      }
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) {
        return [];
      }
      const found: number[] = [];
      for (const item of payload) {
        if (typeof item === "object" && item !== null) {
          const numVal: unknown = Reflect.get(item, "number");
          if (typeof numVal === "number" && numVal > 0) {
            found.push(numVal);
          }
        }
      }
      return found;
    } catch {
      return [];
    }
  }

  #fetchPublishedVersions(packageName: string): readonly string[] {
    const result = spawnSync(
      "npm",
      ["view", packageName, "versions", "--json", "--registry", BetaPackageCleaner.#registryUrl],
      { cwd: this.#repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    if (result.status !== 0) {
      return [];
    }
    try {
      const trimmed = result.stdout.trim();
      const parsed: unknown = JSON.parse(trimmed.length > 0 ? trimmed : "[]");
      if (typeof parsed === "string") {
        return [parsed];
      }
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }

  #fetchDistTags(packageName: string): ReadonlySet<string> {
    const result = spawnSync(
      "npm",
      ["dist-tag", "ls", packageName, "--registry", BetaPackageCleaner.#registryUrl],
      { cwd: this.#repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const tags = new Set<string>();
    if (result.status !== 0) {
      return tags;
    }
    for (const line of result.stdout.split("\n")) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0) {
        tags.add(line.slice(0, colonIdx).trim());
      }
    }
    return tags;
  }

  #removeOrDeprecateVersion(
    packageName: string,
    betaVersion: string,
    dryRun: boolean,
    authFile: string | null,
  ): string {
    const spec = `${packageName}@${betaVersion}`;
    if (dryRun) {
      console.log(`[dry-run] Would unpublish ${spec}`);
      return "Dry-run unpublish";
    }

    const args = ["unpublish", spec, "--force", "--registry", BetaPackageCleaner.#registryUrl];
    if (authFile !== null) {
      args.push("--userconfig", authFile);
    }

    console.log(`Unpublishing ${spec}...`);
    const result = spawnSync("npm", args, {
      cwd: this.#repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.status === 0) {
      return "Unpublished";
    }

    const combinedErr = `${result.stderr}\n${result.stdout}`;
    if (BetaPackageCleaner.isUnpublishPolicyRejection(combinedErr)) {
      console.log(`npm unpublish window expired for ${spec}; deprecating instead...`);
      const depArgs = [
        "deprecate",
        spec,
        "Merged into main; install the latest stable release instead.",
        "--registry",
        BetaPackageCleaner.#registryUrl,
      ];
      if (authFile !== null) {
        depArgs.push("--userconfig", authFile);
      }
      const depResult = spawnSync("npm", depArgs, {
        cwd: this.#repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      if (depResult.status === 0) {
        return "Deprecated (past 72h unpublish window)";
      }
      console.error(`::error::Failed to deprecate ${spec}: ${depResult.stderr}`);
      return "failed";
    }

    console.error(`::error::Failed to unpublish ${spec}: ${combinedErr.trim()}`);
    return "failed";
  }

  #removeDistTag(
    packageName: string,
    tagName: string,
    dryRun: boolean,
    authFile: string | null,
  ): boolean {
    if (dryRun) {
      console.log(`[dry-run] Would remove dist-tag ${tagName} from ${packageName}`);
      return true;
    }
    const args = [
      "dist-tag",
      "rm",
      packageName,
      tagName,
      "--registry",
      BetaPackageCleaner.#registryUrl,
    ];
    if (authFile !== null) {
      args.push("--userconfig", authFile);
    }
    const result = spawnSync("npm", args, {
      cwd: this.#repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.status !== 0) {
      console.error(
        `::error::Failed removing dist-tag ${tagName} from ${packageName}: ${result.stderr}`,
      );
      return false;
    }
    return true;
  }

  #writeSummary(prNumbers: readonly number[], rows: readonly string[]): void {
    const prList = prNumbers.map((num) => `#${String(num)}`).join(", ");
    if (rows.length === 0) {
      this.#appendSummary(
        `### Beta Package Cleanup\n\nChecked merged PR(s) ${prList}: no published beta versions remained.\n`,
      );
      return;
    }
    this.#appendSummary(
      `### Beta Package Cleanup (${prList})\n\n| Target | Action |\n| --- | --- |\n${rows.join("\n")}\n`,
    );
  }

  #appendSummary(markdown: string): void {
    const summaryPath = env["GITHUB_STEP_SUMMARY"];
    if (summaryPath !== undefined && summaryPath.length > 0) {
      appendFileSync(summaryPath, markdown, "utf8");
    }
  }

  static parseCliArgs(rawArgs: readonly string[]): {
    readonly beforeSha: string;
    readonly headSha: string;
    readonly repo: string;
    readonly dryRun: boolean;
  } {
    let beforeSha = env["BEFORE_SHA"] ?? "";
    let headSha = env["HEAD_SHA"] ?? "HEAD";
    let repo = env["GITHUB_REPOSITORY"] ?? "";
    let dryRun = env["DRY_RUN"] === "true";

    for (let index = 0; index < rawArgs.length; index += 1) {
      const flag = rawArgs[index];
      const next = rawArgs[index + 1] ?? "";
      if (flag === "--before") {
        beforeSha = next;
        index += 1;
      } else if (flag === "--sha") {
        headSha = next;
        index += 1;
      } else if (flag === "--repo") {
        repo = next;
        index += 1;
      } else if (flag === "--dry-run") {
        dryRun = next === "true";
        index += 1;
      }
    }
    return { beforeSha, headSha, repo, dryRun };
  }

  static async main(rawArgs: readonly string[] = argv.slice(2)): Promise<number> {
    const cli = BetaPackageCleaner.parseCliArgs(rawArgs);
    const cleaner = new BetaPackageCleaner();
    const status = await cleaner.run(cli);
    return status;
  }
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  const status = await BetaPackageCleaner.main();
  exit(status);
}
