/* oxlint-disable import/no-nodejs-modules, no-console */
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { argv, env, exit } from "node:process";
import { fileURLToPath } from "node:url";

import { ChangeDetector } from "./change_detector.ts";

export class PackagePublisher {
  static readonly #registryUrl = "https://registry.npmjs.org";
  static readonly #distTagRe = /^[A-Za-z0-9._-]+$/;
  static readonly #shortShaRe = /^[0-9a-f]{7,40}$/i;

  readonly #repoRoot: string;

  constructor(repoRoot: string = resolve(fileURLToPath(new URL("../..", import.meta.url)))) {
    this.#repoRoot = repoRoot;
  }

  static formatBetaVersion(baseVersion: string, prNumber: number | string, sha: string): string {
    const cleanBase = baseVersion.split("-")[0] ?? baseVersion;
    const prText = typeof prNumber === "number" ? String(Math.trunc(prNumber)) : prNumber.trim();
    const parsedPr = Number.parseInt(prText, 10);
    if (!Number.isFinite(parsedPr) || parsedPr <= 0) {
      throw new Error(`Invalid pull request number for beta publish: ${prText}`);
    }
    const trimmedSha = sha.trim().toLowerCase();
    if (!PackagePublisher.#shortShaRe.test(trimmedSha)) {
      throw new Error(`Invalid commit SHA for beta publish: ${sha}`);
    }
    const shortSha = trimmedSha.slice(0, 7);
    return `${cleanBase}-beta.pr${String(parsedPr)}.${shortSha}`;
  }

  static formatBetaDistTag(prNumber: number | string): string {
    const prText = typeof prNumber === "number" ? String(Math.trunc(prNumber)) : prNumber.trim();
    const parsedPr = Number.parseInt(prText, 10);
    if (!Number.isFinite(parsedPr) || parsedPr <= 0) {
      throw new Error(`Invalid pull request number for beta dist-tag: ${prText}`);
    }
    return `beta-pr-${String(parsedPr)}`;
  }

  static sortTopologically<
    T extends { readonly name: string; readonly internalDeps?: readonly string[] },
  >(packages: readonly T[]): readonly T[] {
    const byName = new Map(packages.map((pkg) => [pkg.name, pkg]));
    const visited = new Set<string>();
    const ordered: T[] = [];

    const visit = (pkg: T): void => {
      if (visited.has(pkg.name)) {
        return;
      }
      visited.add(pkg.name);
      for (const depName of pkg.internalDeps ?? []) {
        const dep = byName.get(depName);
        if (dep !== undefined) {
          visit(dep);
        }
      }
      ordered.push(pkg);
    };

    for (const pkg of packages) {
      visit(pkg);
    }
    return ordered;
  }

  isVersionPublished(packageName: string, version: string): boolean {
    const result = spawnSync(
      "npm",
      ["view", `${packageName}@${version}`, "version", "--registry", PackagePublisher.#registryUrl],
      { cwd: this.#repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const stdoutText = result.stdout.trim();
    if (result.status === 0) {
      return stdoutText === version;
    }
    const combined = `${result.stderr}\n${result.stdout}`;
    if (
      combined.includes("E404") ||
      combined.includes("404") ||
      combined.includes("Not Found") ||
      combined.includes("No match found")
    ) {
      return false;
    }
    throw new Error(
      `Failed checking npm registry for ${packageName}@${version}: ${combined.trim()}`,
    );
  }

  run(options: {
    readonly mode: "release" | "beta";
    readonly packages?: ReadonlyArray<{ readonly dir: string }>;
    readonly tag?: string;
    readonly prNumber?: string;
    readonly sha?: string;
    readonly dryRun?: boolean;
    readonly isFork?: boolean;
  }): number {
    const mode = options.mode;
    const isFork = options.isFork === true;
    const token = (env["NODE_AUTH_TOKEN"] ?? "").trim();
    let dryRun = options.dryRun === true;

    if (!dryRun && token.length === 0) {
      if (mode === "beta" && isFork) {
        console.log(
          "Fork pull request detected without NPM_TOKEN; executing beta publish in --dry-run mode.",
        );
        dryRun = true;
      } else {
        console.error(
          "::error::NPM_TOKEN secret is not set. Configure NPM_TOKEN in GitHub repository secrets before publishing.",
        );
        return 1;
      }
    }

    const targets = this.#resolveTargetPackages(mode, options.packages);
    if (targets.length === 0) {
      const heading = mode === "beta" ? "Beta Publish Summary" : "Release Publish Summary";
      console.log(`No publishable packages targeted for ${mode} publish.`);
      this.#appendSummary(`### ${heading}\n\nNo publishable packages required publishing.\n`);
      return 0;
    }

    const authTempDir = dryRun ? null : mkdtempSync(join(tmpdir(), "voloux-npm-auth-"));
    const authFile = authTempDir !== null ? join(authTempDir, "publish.npmrc") : null;
    if (authFile !== null) {
      writeFileSync(
        authFile,
        `//registry.npmjs.org/:_authToken=${token}\nregistry=${PackagePublisher.#registryUrl}/\n`,
        { encoding: "utf8", mode: 0o600 },
      );
    }

    const summaryRows: string[] = [];
    try {
      for (const pkg of targets) {
        const targetVersion =
          mode === "beta"
            ? PackagePublisher.formatBetaVersion(
                pkg.version,
                options.prNumber ?? "",
                options.sha ?? "",
              )
            : pkg.version;
        let distTag = "latest";
        if (mode === "beta") {
          distTag = PackagePublisher.formatBetaDistTag(options.prNumber ?? "");
        } else if (options.tag !== undefined && options.tag.length > 0) {
          distTag = options.tag;
        }

        if (!PackagePublisher.#distTagRe.test(distTag)) {
          console.error(`::error::Invalid npm dist-tag: ${distTag}`);
          return 1;
        }

        if (!dryRun && this.isVersionPublished(pkg.name, targetVersion)) {
          console.log(`Skipping ${pkg.name}@${targetVersion}: already published on npm.`);
          summaryRows.push(
            `| \`${pkg.name}\` | \`${targetVersion}\` | \`${distTag}\` | Skipped (already published) |`,
          );
          continue;
        }

        const published = this.#publishSinglePackage({
          pkg,
          targetVersion,
          distTag,
          mode,
          dryRun,
          authFile,
        });
        if (!published) {
          summaryRows.push(`| \`${pkg.name}\` | \`${targetVersion}\` | \`${distTag}\` | Failed |`);
          this.#writeSummary(mode, summaryRows);
          return 1;
        }

        summaryRows.push(
          `| \`${pkg.name}\` | \`${targetVersion}\` | \`${distTag}\` | ${dryRun ? "Dry-run passed" : "Published"} |`,
        );
      }
    } finally {
      if (authTempDir !== null) {
        rmSync(authTempDir, { recursive: true, force: true });
      }
    }

    this.#writeSummary(mode, summaryRows);
    return 0;
  }

  #resolveTargetPackages(
    mode: "release" | "beta",
    explicitPackages?: ReadonlyArray<{ readonly dir: string }>,
  ): ReadonlyArray<{
    readonly dir: string;
    readonly name: string;
    readonly version: string;
    readonly internalDeps: readonly string[];
  }> {
    const detector = new ChangeDetector(this.#repoRoot);
    const allPublishable = PackagePublisher.sortTopologically(
      detector
        .discoverWorkspaceProjects()
        .filter((project) => project.group === "packages" && !project.isPrivate),
    );
    if (mode === "release") {
      return allPublishable;
    }
    const allowedDirs = new Set((explicitPackages ?? []).map((pkg) => pkg.dir));
    return allPublishable.filter((pkg) => allowedDirs.has(pkg.dir));
  }

  #publishSinglePackage(input: {
    readonly pkg: { readonly dir: string; readonly name: string; readonly version: string };
    readonly targetVersion: string;
    readonly distTag: string;
    readonly mode: "release" | "beta";
    readonly dryRun: boolean;
    readonly authFile: string | null;
  }): boolean {
    const { pkg, targetVersion, distTag, mode, dryRun, authFile } = input;
    const manifestPath = join(this.#repoRoot, pkg.dir, "package.json");
    const originalManifest = readFileSync(manifestPath, "utf8");
    const shouldRewriteVersion = mode === "beta" && targetVersion !== pkg.version;

    try {
      if (shouldRewriteVersion) {
        const parsed: unknown = JSON.parse(originalManifest);
        if (typeof parsed !== "object" || parsed === null) {
          return false;
        }
        Reflect.set(parsed, "version", targetVersion);
        writeFileSync(manifestPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      }

      const publishArgs = [
        "--filter",
        pkg.name,
        "publish",
        "--no-git-checks",
        "--access",
        "public",
        "--tag",
        distTag,
        "--registry",
        PackagePublisher.#registryUrl,
      ];
      if (dryRun) {
        publishArgs.push("--dry-run");
      } else if (authFile !== null) {
        publishArgs.push("--npmrc-auth-file", authFile);
      }

      console.log(
        `Publishing ${pkg.name}@${targetVersion} (tag=${distTag}${dryRun ? ", dry-run" : ""})...`,
      );
      const result = spawnSync("pnpm", publishArgs, { cwd: this.#repoRoot, stdio: "inherit", env });
      if (result.status !== 0 || result.signal !== null) {
        console.error(
          `::error::Failed to publish ${pkg.name}@${targetVersion}. Stopping immediately.`,
        );
        return false;
      }
      return true;
    } finally {
      if (shouldRewriteVersion) {
        writeFileSync(manifestPath, originalManifest, "utf8");
      }
    }
  }

  #writeSummary(mode: "release" | "beta", rows: readonly string[]): void {
    const heading = mode === "beta" ? "Beta Package Publish Summary" : "Release Publish Summary";
    this.#appendSummary(
      `### ${heading}\n\n| Package | Version | Dist-Tag | Status |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n`,
    );
  }

  #appendSummary(markdown: string): void {
    const summaryPath = env["GITHUB_STEP_SUMMARY"];
    if (summaryPath !== undefined && summaryPath.length > 0) {
      appendFileSync(summaryPath, markdown, "utf8");
    }
  }

  static parseCliArgs(rawArgs: readonly string[]): {
    readonly mode: "release" | "beta";
    readonly packagesJson: string;
    readonly tag: string;
    readonly prNumber: string;
    readonly sha: string;
    readonly dryRun: boolean;
    readonly isFork: boolean;
  } {
    let mode: "release" | "beta" = "release";
    let packagesJson = env["CHANGED_PUBLISHABLE_JSON"] ?? "[]";
    let tag = env["DIST_TAG"] ?? "latest";
    let prNumber = env["PR_NUMBER"] ?? "";
    let sha = env["HEAD_SHA"] ?? "";
    let dryRun = env["DRY_RUN"] === "true";
    let isFork = env["IS_FORK"] === "true";

    for (let index = 0; index < rawArgs.length; index += 1) {
      const flag = rawArgs[index];
      const next = rawArgs[index + 1] ?? "";
      if (flag === "--mode") {
        mode = next === "beta" ? "beta" : "release";
        index += 1;
      } else if (flag === "--packages-json") {
        packagesJson = next;
        index += 1;
      } else if (flag === "--tag") {
        tag = next;
        index += 1;
      } else if (flag === "--pr") {
        prNumber = next;
        index += 1;
      } else if (flag === "--sha") {
        sha = next;
        index += 1;
      } else if (flag === "--dry-run") {
        dryRun = next === "true";
        index += 1;
      } else if (flag === "--is-fork") {
        isFork = next === "true";
        index += 1;
      }
    }
    return { mode, packagesJson, tag, prNumber, sha, dryRun, isFork };
  }

  static main(rawArgs: readonly string[] = argv.slice(2)): number {
    const cli = PackagePublisher.parseCliArgs(rawArgs);
    const parsedRaw: unknown = JSON.parse(cli.packagesJson.length > 0 ? cli.packagesJson : "[]");
    const packages: Array<{ readonly dir: string }> = [];
    if (Array.isArray(parsedRaw)) {
      for (const item of parsedRaw) {
        if (typeof item === "object" && item !== null) {
          const dirVal: unknown = Reflect.get(item, "dir");
          if (typeof dirVal === "string") {
            packages.push({ dir: dirVal });
          }
        }
      }
    }
    const publisher = new PackagePublisher();
    return publisher.run({
      mode: cli.mode,
      packages,
      tag: cli.tag,
      prNumber: cli.prNumber,
      sha: cli.sha,
      dryRun: cli.dryRun,
      isFork: cli.isFork,
    });
  }
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  exit(PackagePublisher.main());
}
