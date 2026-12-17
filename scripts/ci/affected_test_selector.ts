/* oxlint-disable import/no-nodejs-modules, no-console */
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { argv, env, exit } from "node:process";
import { fileURLToPath } from "node:url";

import { ChangeDetector } from "./change_detector.ts";

export class AffectedTestSelector {
  static readonly #sourceExtensions: readonly string[] = [".ts", ".tsx", ".js", ".mjs"];
  static readonly #resolveExtensions: readonly string[] = [
    ".ts",
    ".tsx",
    ".web.ts",
    ".web.tsx",
    ".electron.ts",
    ".electron.tsx",
    ".native.ts",
    ".native.tsx",
    ".js",
    ".mjs",
  ];
  static readonly #indexCandidates: readonly string[] = [
    "index.ts",
    "index.tsx",
    "index.web.ts",
    "index.web.tsx",
    "index.electron.ts",
    "index.electron.tsx",
    "index.native.ts",
    "index.native.tsx",
    "index.js",
    "index.mjs",
  ];
  static readonly #testSuffixes: readonly string[] = [
    ".test.ts",
    ".test.tsx",
    ".test.mjs",
    ".test.js",
  ];
  static readonly #skipDirs = new Set([
    "node_modules",
    "dist",
    ".next",
    ".turbo",
    "storybook-static",
    "coverage",
  ]);
  static readonly #importExportRe =
    /(?:import|export)\s+(?:type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']|import\s+["']([^"']+)["']/g;

  readonly #repoRoot: string;

  constructor(repoRoot: string = resolve(fileURLToPath(new URL("../..", import.meta.url)))) {
    this.#repoRoot = repoRoot;
  }

  selectForWorkspace(options: {
    readonly isMain?: boolean;
    readonly isDraft?: boolean;
    readonly diffUnavailable?: boolean;
    readonly rootConfigChanged?: boolean;
    readonly changedFiles?: ReadonlyArray<{ readonly status: string; readonly path: string }>;
  }): {
    readonly skippedForDraft: boolean;
    readonly projects: ReadonlyArray<{
      readonly projectDir: string;
      readonly projectName: string;
      readonly elementTests: readonly string[];
      readonly systemTests: readonly string[];
      readonly allTests: readonly string[];
    }>;
    readonly totalTests: number;
  } {
    const detector = new ChangeDetector(this.#repoRoot);
    const projects = detector.discoverWorkspaceProjects();
    const isMain = options.isMain === true;
    const isDraft = options.isDraft === true;
    const diffUnavailable = options.diffUnavailable === true;
    const rootConfigChanged = options.rootConfigChanged === true;
    const changedFiles = options.changedFiles ?? [];

    if (isDraft) {
      return { skippedForDraft: true, projects: [], totalTests: 0 };
    }

    const changedProjectDirs = new Set<string>();
    for (const entry of changedFiles) {
      const matched = projects.find(
        (project) => entry.path === project.dir || entry.path.startsWith(`${project.dir}/`),
      );
      if (matched !== undefined) {
        changedProjectDirs.add(matched.dir);
      }
    }

    const uiChanged = changedProjectDirs.has("packages/ui");
    const uiConfigOrComponentsChanged = changedFiles.some(
      (entry) =>
        entry.path.startsWith("packages/ui/src/config/") ||
        entry.path.startsWith("packages/ui/src/components/"),
    );

    const targetProjects = projects.filter((project) => {
      if (diffUnavailable || rootConfigChanged) {
        return true;
      }
      if (changedProjectDirs.has(project.dir)) {
        return true;
      }
      if (
        isMain &&
        uiChanged &&
        uiConfigOrComponentsChanged &&
        (project.dir === "apps/storybook" || project.dir === "apps/ui-builder")
      ) {
        return true;
      }
      return false;
    });

    const projectPlans: Array<{
      readonly projectDir: string;
      readonly projectName: string;
      readonly elementTests: readonly string[];
      readonly systemTests: readonly string[];
      readonly allTests: readonly string[];
    }> = [];

    for (const project of targetProjects) {
      const projectChangedFiles = changedFiles
        .filter((entry) => entry.path === project.dir || entry.path.startsWith(`${project.dir}/`))
        .map((entry) => ({
          status: entry.status,
          path: entry.path.startsWith(`${project.dir}/`)
            ? entry.path.slice(project.dir.length + 1)
            : entry.path,
        }));

      const fullProject =
        diffUnavailable ||
        rootConfigChanged ||
        (isMain && projectChangedFiles.length === 0 && project.group === "apps");

      const plan = this.selectForProject(project.dir, project.name, projectChangedFiles, {
        fullProject,
      });
      if (plan.allTests.length > 0) {
        projectPlans.push(plan);
      }
    }

    const totalTests = projectPlans.reduce((sum, plan) => sum + plan.allTests.length, 0);
    return { skippedForDraft: false, projects: projectPlans, totalTests };
  }

  selectForProject(
    projectDir: string,
    projectName: string,
    changedProjectFiles: ReadonlyArray<{ readonly status: string; readonly path: string }>,
    options: { readonly fullProject?: boolean } = {},
  ): {
    readonly projectDir: string;
    readonly projectName: string;
    readonly elementTests: readonly string[];
    readonly systemTests: readonly string[];
    readonly allTests: readonly string[];
  } {
    const absProjectDir = join(this.#repoRoot, projectDir);
    const allFiles = this.#collectProjectFiles(absProjectDir);
    const allTestFiles = allFiles.filter((file) => this.#isTestFile(file)).toSorted();

    if (allTestFiles.length === 0) {
      return { projectDir, projectName, elementTests: [], systemTests: [], allTests: [] };
    }

    const manifestChanged = changedProjectFiles.some(
      (entry) =>
        entry.path === "package.json" ||
        entry.path === "tsconfig.json" ||
        entry.path === "tsconfig.build.json" ||
        entry.path === "tests/tsconfig.json",
    );

    if (options.fullProject === true || manifestChanged) {
      return this.#partitionPlan(projectDir, projectName, allTestFiles);
    }

    const graph = this.#buildSymbolAwareGraph(absProjectDir, allFiles);
    const selectedTests = new Set<string>();
    const affectedSourceFiles = new Set<string>();

    for (const entry of changedProjectFiles) {
      const relPath = entry.path;
      if (this.#isTestFile(relPath)) {
        if (allTestFiles.includes(relPath)) {
          selectedTests.add(relPath);
        }
        continue;
      }

      if (relPath.startsWith("src/") && this.#isSourceFile(relPath)) {
        affectedSourceFiles.add(relPath);
        const elementDir = this.#resolveElementFolder(relPath);
        if (elementDir !== null) {
          for (const testFile of allTestFiles) {
            if (testFile.startsWith(`${elementDir}/tests/`)) {
              selectedTests.add(testFile);
            }
          }
        }
      }
    }

    const allAffectedSourceFiles = new Set<string>(affectedSourceFiles);

    if (affectedSourceFiles.size > 0) {
      const reverseReachable = this.#collectReverseDependents(
        affectedSourceFiles,
        graph.reverseEdges,
      );
      for (const file of reverseReachable) {
        if (this.#isTestFile(file)) {
          selectedTests.add(file);
        } else if (file.startsWith("src/")) {
          allAffectedSourceFiles.add(file);
          const elementDir = this.#resolveElementFolder(file);
          if (elementDir !== null) {
            for (const testFile of allTestFiles) {
              if (testFile.startsWith(`${elementDir}/tests/`)) {
                selectedTests.add(testFile);
              }
            }
          }
        }
      }
    }

    this.#applySystemTestTriggers(
      projectDir,
      changedProjectFiles,
      allAffectedSourceFiles,
      allTestFiles,
      selectedTests,
    );

    return this.#partitionPlan(projectDir, projectName, [...selectedTests].toSorted());
  }

  #applySystemTestTriggers(
    projectDir: string,
    changedProjectFiles: ReadonlyArray<{ readonly status: string; readonly path: string }>,
    affectedSourceFiles: ReadonlySet<string>,
    allTestFiles: readonly string[],
    selectedTests: Set<string>,
  ): void {
    if (projectDir === "packages/ui") {
      const completenessTest = "tests/package_completeness.test.ts";
      const uniformityTest = "tests/uniformity_matrix.test.ts";
      const electronTest = "tests/electron_compatibility.test.ts";

      const triggersCompleteness = changedProjectFiles.some(
        (entry) =>
          entry.path === "package.json" ||
          entry.path.endsWith("/README.md") ||
          entry.path === "README.md" ||
          (entry.path.startsWith("src/") &&
            (entry.status === "A" || entry.status === "D" || entry.status === "R")),
      );
      if (triggersCompleteness && allTestFiles.includes(completenessTest)) {
        selectedTests.add(completenessTest);
      }

      const runtimeRoots = [
        "src/components/",
        "src/config/",
        "src/tokens/",
        "src/surface/",
        "src/primitives/",
        "src/motion/",
        "src/shared/",
        "src/hooks/",
        "src/i18n/",
        "src/core/",
        "src/domains/",
      ];
      const touchesUiRuntime = [...affectedSourceFiles].some(
        (file) => file === "src/index.ts" || runtimeRoots.some((prefix) => file.startsWith(prefix)),
      );
      if (touchesUiRuntime && allTestFiles.includes(uniformityTest)) {
        selectedTests.add(uniformityTest);
      }

      const electronRoots = [
        "src/core/electron/",
        "src/components/",
        "src/surface/",
        "src/primitives/",
        "src/motion/",
      ];
      const touchesElectron = [...affectedSourceFiles].some(
        (file) =>
          file.includes(".electron.") || electronRoots.some((prefix) => file.startsWith(prefix)),
      );
      if (touchesElectron && allTestFiles.includes(electronTest)) {
        selectedTests.add(electronTest);
      }
      return;
    }

    if (projectDir === "packages/server") {
      const touchesBin = changedProjectFiles.some((entry) => entry.path.startsWith("bin/"));
      if (touchesBin) {
        for (const testFile of allTestFiles) {
          if (testFile.startsWith("src/cli/tests/")) {
            selectedTests.add(testFile);
          }
        }
      }

      const touchesRootBarrel = changedProjectFiles.some((entry) => entry.path === "src/index.ts");
      if (touchesRootBarrel) {
        for (const testFile of allTestFiles) {
          if (testFile.startsWith("tests/")) {
            selectedTests.add(testFile);
          }
        }
      }
      return;
    }

    if (
      (projectDir === "apps/storybook" || projectDir === "apps/ui-builder") &&
      changedProjectFiles.length > 0
    ) {
      for (const testFile of allTestFiles) {
        selectedTests.add(testFile);
      }
    }
  }

  #partitionPlan(
    projectDir: string,
    projectName: string,
    sortedTests: readonly string[],
  ): {
    readonly projectDir: string;
    readonly projectName: string;
    readonly elementTests: readonly string[];
    readonly systemTests: readonly string[];
    readonly allTests: readonly string[];
  } {
    const elementTests = sortedTests.filter((file) => file.startsWith("src/"));
    const systemTests = sortedTests.filter((file) => !file.startsWith("src/"));
    return { projectDir, projectName, elementTests, systemTests, allTests: sortedTests };
  }

  #collectProjectFiles(absProjectDir: string): readonly string[] {
    const files: string[] = [];
    const walk = (currentDir: string): void => {
      if (!existsSync(currentDir)) {
        return;
      }
      for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!AffectedTestSelector.#skipDirs.has(entry.name)) {
            walk(join(currentDir, entry.name));
          }
          continue;
        }
        const relPath = relative(absProjectDir, join(currentDir, entry.name)).replaceAll("\\", "/");
        if (this.#isSourceFile(relPath) || this.#isTestFile(relPath)) {
          files.push(relPath);
        }
      }
    };
    walk(join(absProjectDir, "src"));
    walk(join(absProjectDir, "tests"));
    return files;
  }

  #isTestFile(relPath: string): boolean {
    return AffectedTestSelector.#testSuffixes.some((suffix) => relPath.endsWith(suffix));
  }

  #isSourceFile(relPath: string): boolean {
    if (this.#isTestFile(relPath)) {
      return false;
    }
    return AffectedTestSelector.#sourceExtensions.some((ext) => relPath.endsWith(ext));
  }

  #resolveElementFolder(relPath: string): string | null {
    const parts = relPath.split("/");
    if (parts[0] !== "src" || parts.length < 3) {
      return null;
    }
    const section = parts[1];
    if (section === undefined) {
      return null;
    }
    if (section === "components" || section === "hooks" || section === "core") {
      if (section === "core" && parts[2] === "mvc" && parts[3] === "hooks" && parts.length >= 6) {
        return parts.slice(0, 5).join("/");
      }
      if (parts.length >= 4 && parts[2] !== "tests") {
        return parts.slice(0, 3).join("/");
      }
      return `src/${section}`;
    }
    if (
      (parts[2] === "components" || parts[2] === "hooks") &&
      parts.length >= 5 &&
      parts[3] !== "tests"
    ) {
      return parts.slice(0, 4).join("/");
    }
    return `src/${section}`;
  }

  #buildSymbolAwareGraph(
    absProjectDir: string,
    allFiles: readonly string[],
  ): { readonly reverseEdges: ReadonlyMap<string, ReadonlySet<string>> } {
    const fileSet = new Set(allFiles);
    const packageExports = this.#readSelfExportMap(absProjectDir);
    const parsedByFile = new Map<
      string,
      {
        readonly imports: ReadonlyArray<{
          readonly target: string;
          readonly namedSymbols: readonly string[];
        }>;
        readonly namedReExports: ReadonlyArray<{
          readonly target: string;
          readonly exportedNames: readonly string[];
        }>;
        readonly starReExports: readonly string[];
      }
    >();

    for (const relPath of allFiles) {
      const source = readFileSync(join(absProjectDir, relPath), "utf8");
      parsedByFile.set(relPath, this.#parseModuleEdges(relPath, source, fileSet, packageExports));
    }

    const exportIndexCache = new Map<string, readonly string[]>();
    const resolveSymbolTargets = (
      barrelFile: string,
      symbolName: string,
      visited = new Set<string>(),
    ): readonly string[] => {
      const cacheKey = `${barrelFile}::${symbolName}`;
      const cached = exportIndexCache.get(cacheKey);
      if (cached !== undefined) {
        return cached;
      }
      if (visited.has(barrelFile)) {
        return [];
      }
      visited.add(barrelFile);
      const parsed = parsedByFile.get(barrelFile);
      if (parsed === undefined) {
        return [];
      }

      const targets: string[] = [];
      for (const reExport of parsed.namedReExports) {
        if (reExport.exportedNames.includes(symbolName)) {
          const deeper = resolveSymbolTargets(reExport.target, symbolName, new Set(visited));
          targets.push(...(deeper.length > 0 ? deeper : [reExport.target]));
        }
      }
      if (targets.length === 0) {
        for (const starTarget of parsed.starReExports) {
          const deeper = resolveSymbolTargets(starTarget, symbolName, new Set(visited));
          if (deeper.length > 0) {
            targets.push(...deeper);
          }
        }
      }
      if (targets.length === 0) {
        targets.push(barrelFile);
      }
      const uniqueTargets = [...new Set(targets)];
      exportIndexCache.set(cacheKey, uniqueTargets);
      return uniqueTargets;
    };

    const reverseEdges = new Map<string, Set<string>>();
    const addEdge = (dependency: string, dependent: string): void => {
      let bucket = reverseEdges.get(dependency);
      if (bucket === undefined) {
        bucket = new Set();
        reverseEdges.set(dependency, bucket);
      }
      bucket.add(dependent);
    };

    for (const [relPath, parsed] of parsedByFile.entries()) {
      for (const imp of parsed.imports) {
        const targetParsed = parsedByFile.get(imp.target);
        const isBarrel =
          targetParsed !== undefined &&
          (targetParsed.namedReExports.length > 0 || targetParsed.starReExports.length > 0);

        if (isBarrel && imp.namedSymbols.length > 0) {
          for (const symbol of imp.namedSymbols) {
            for (const resolved of resolveSymbolTargets(imp.target, symbol)) {
              addEdge(resolved, relPath);
            }
          }
        } else {
          addEdge(imp.target, relPath);
        }
      }
      for (const reExport of parsed.namedReExports) {
        addEdge(reExport.target, relPath);
      }
      for (const starTarget of parsed.starReExports) {
        addEdge(starTarget, relPath);
      }
    }

    return { reverseEdges };
  }

  #readSelfExportMap(absProjectDir: string): ReadonlyMap<string, string> {
    const manifestPath = join(absProjectDir, "package.json");
    const exportMap = new Map<string, string>();
    if (!existsSync(manifestPath)) {
      return exportMap;
    }
    const parsed: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (typeof parsed !== "object" || parsed === null) {
      return exportMap;
    }
    const rawName: unknown = Reflect.get(parsed, "name");
    const rawExports: unknown = Reflect.get(parsed, "exports");
    if (
      typeof rawName !== "string" ||
      rawName.length === 0 ||
      typeof rawExports !== "object" ||
      rawExports === null
    ) {
      return exportMap;
    }
    for (const [subpath, target] of Object.entries(rawExports)) {
      const specifier = subpath === "." ? rawName : `${rawName}/${subpath.replace(/^\.\//, "")}`;
      const rawDistPath = this.#extractDefaultExportPath(target);
      if (rawDistPath !== null) {
        exportMap.set(specifier, rawDistPath);
      }
    }
    return exportMap;
  }

  #extractDefaultExportPath(target: unknown): string | null {
    if (typeof target === "string") {
      return target;
    }
    if (typeof target !== "object" || target === null) {
      return null;
    }
    const defaultField: unknown = Reflect.get(target, "default");
    if (typeof defaultField === "string") {
      return defaultField;
    }
    if (typeof defaultField === "object" && defaultField !== null) {
      return this.#extractDefaultExportPath(defaultField);
    }
    const browserField: unknown = Reflect.get(target, "browser");
    if (typeof browserField === "object" && browserField !== null) {
      return this.#extractDefaultExportPath(browserField);
    }
    return null;
  }

  #parseModuleEdges(
    relPath: string,
    source: string,
    fileSet: ReadonlySet<string>,
    packageExports: ReadonlyMap<string, string>,
  ): {
    readonly imports: ReadonlyArray<{
      readonly target: string;
      readonly namedSymbols: readonly string[];
    }>;
    readonly namedReExports: ReadonlyArray<{
      readonly target: string;
      readonly exportedNames: readonly string[];
    }>;
    readonly starReExports: readonly string[];
  } {
    const imports: Array<{ readonly target: string; readonly namedSymbols: readonly string[] }> =
      [];
    const namedReExports: Array<{
      readonly target: string;
      readonly exportedNames: readonly string[];
    }> = [];
    const starReExports: string[] = [];

    AffectedTestSelector.#importExportRe.lastIndex = 0;
    let match = AffectedTestSelector.#importExportRe.exec(source);
    while (match !== null) {
      const fullStatement = match[0];
      const clause = (match[1] ?? "").trim();
      const specifier = match[2] ?? match[3] ?? "";
      const targets = this.#resolveSpecifierTargets(relPath, specifier, fileSet, packageExports);

      if (targets.length > 0) {
        if (fullStatement.startsWith("export")) {
          if (clause.startsWith("*")) {
            starReExports.push(...targets);
          } else {
            const exportedNames = this.#parseNamedClause(clause, true);
            for (const target of targets) {
              namedReExports.push({ target, exportedNames });
            }
          }
        } else {
          const namedSymbols = this.#parseNamedClause(clause, false);
          for (const target of targets) {
            imports.push({ target, namedSymbols });
          }
        }
      }
      match = AffectedTestSelector.#importExportRe.exec(source);
    }

    return { imports, namedReExports, starReExports };
  }

  #parseNamedClause(clause: string, isExport: boolean): readonly string[] {
    const braceMatch = /\{([\s\S]*?)\}/.exec(clause);
    if (braceMatch === null) {
      return [];
    }
    return (braceMatch[1] ?? "")
      .split(",")
      .map((part) => part.replace(/^type\s+/, "").trim())
      .filter((part) => part.length > 0)
      .map((part) => {
        const aliasParts = part.split(/\s+as\s+/);
        if (aliasParts.length === 2) {
          const chosen = isExport ? aliasParts[1] : aliasParts[0];
          return (chosen ?? part).trim();
        }
        return part;
      });
  }

  #resolveSpecifierTargets(
    fromFile: string,
    specifier: string,
    fileSet: ReadonlySet<string>,
    packageExports: ReadonlyMap<string, string>,
  ): readonly string[] {
    let rawRelative: string | null = null;
    if (specifier.startsWith(".")) {
      const joined = posix.normalize(posix.join(dirname(fromFile), specifier));
      rawRelative = joined.startsWith("dist/") ? `src/${joined.slice(5)}` : joined;
    } else {
      const exportTarget = packageExports.get(specifier);
      if (exportTarget !== undefined) {
        const mapped = exportTarget.replace(/^\.\//, "");
        rawRelative = mapped.startsWith("dist/") ? `src/${mapped.slice(5)}` : mapped;
      }
    }

    if (rawRelative === null) {
      return [];
    }

    const withoutJs = rawRelative.replace(/\.(?:js|mjs|ts|tsx)$/, "");
    const withoutPlatform = withoutJs.replace(/\.(?:web|electron|native)$/, "");
    const matched = new Set<string>();

    if (fileSet.has(rawRelative)) {
      matched.add(rawRelative);
    }
    for (const ext of AffectedTestSelector.#resolveExtensions) {
      const candidate = `${withoutJs}${ext}`;
      if (fileSet.has(candidate)) {
        matched.add(candidate);
      }
      const platformCandidate = `${withoutPlatform}${ext}`;
      if (fileSet.has(platformCandidate)) {
        matched.add(platformCandidate);
      }
    }
    for (const indexName of AffectedTestSelector.#indexCandidates) {
      const candidate = posix.join(withoutJs, indexName);
      if (fileSet.has(candidate)) {
        matched.add(candidate);
      }
    }

    return [...matched];
  }

  #collectReverseDependents(
    seedFiles: ReadonlySet<string>,
    reverseEdges: ReadonlyMap<string, ReadonlySet<string>>,
  ): ReadonlySet<string> {
    const visited = new Set(seedFiles);
    const queue = [...seedFiles];
    while (queue.length > 0) {
      const current = queue.shift();
      if (current === undefined) {
        continue;
      }
      const dependents = reverseEdges.get(current);
      if (dependents === undefined) {
        continue;
      }
      for (const next of dependents) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return visited;
  }

  static parseCliArgs(rawArgs: readonly string[]): {
    readonly isMain: boolean;
    readonly isDraft: boolean;
    readonly diffUnavailable: boolean;
    readonly rootConfigChanged: boolean;
    readonly changedFilesJson: string;
    readonly planOutputFile: string;
    readonly githubOutput: string;
  } {
    let isMain = false;
    let isDraft = false;
    let diffUnavailable = false;
    let rootConfigChanged = false;
    let changedFilesJson = env["CHANGED_FILES_JSON"] ?? "[]";
    let planOutputFile = "";
    let githubOutput = "";

    for (let index = 0; index < rawArgs.length; index += 1) {
      const flag = rawArgs[index];
      const next = rawArgs[index + 1] ?? "";
      if (flag === "--is-main") {
        isMain = next === "true";
        index += 1;
      } else if (flag === "--is-draft") {
        isDraft = next === "true";
        index += 1;
      } else if (flag === "--diff-unavailable") {
        diffUnavailable = next === "true";
        index += 1;
      } else if (flag === "--root-config-changed") {
        rootConfigChanged = next === "true";
        index += 1;
      } else if (flag === "--changed-files-json") {
        changedFilesJson = next;
        index += 1;
      } else if (flag === "--plan-output-file") {
        planOutputFile = next;
        index += 1;
      } else if (flag === "--github-output") {
        githubOutput = next;
        index += 1;
      }
    }
    return {
      isMain,
      isDraft,
      diffUnavailable,
      rootConfigChanged,
      changedFilesJson,
      planOutputFile,
      githubOutput,
    };
  }

  static main(rawArgs: readonly string[] = argv.slice(2)): number {
    const cli = AffectedTestSelector.parseCliArgs(rawArgs);
    const parsedRaw: unknown = JSON.parse(cli.changedFilesJson);
    const changedFiles: Array<{ readonly status: string; readonly path: string }> = [];
    if (Array.isArray(parsedRaw)) {
      for (const item of parsedRaw) {
        if (typeof item === "object" && item !== null) {
          const statusVal: unknown = Reflect.get(item, "status");
          const pathVal: unknown = Reflect.get(item, "path");
          if (typeof statusVal === "string" && typeof pathVal === "string") {
            changedFiles.push({ status: statusVal, path: pathVal });
          }
        }
      }
    }

    const selector = new AffectedTestSelector();
    const plan = selector.selectForWorkspace({
      isMain: cli.isMain,
      isDraft: cli.isDraft,
      diffUnavailable: cli.diffUnavailable,
      rootConfigChanged: cli.rootConfigChanged,
      changedFiles,
    });
    const serialized = JSON.stringify(plan);
    if (cli.planOutputFile.length > 0) {
      writeFileSync(cli.planOutputFile, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
    }
    if (cli.githubOutput.length > 0) {
      appendFileSync(
        cli.githubOutput,
        `has_tests=${String(plan.totalTests > 0)}\ntest_plan_json=${serialized}\n`,
        "utf8",
      );
    }
    console.log(JSON.stringify(plan, null, 2));
    return 0;
  }
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  exit(AffectedTestSelector.main());
}
