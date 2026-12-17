import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { execPath } from "node:process";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { DEFAULT_FORMAT_IGNORES, FormatConfigController } from "../dist/oxfmt/index.js";

const testsDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(testsDir, "..");
const workspaceRoot = resolve(packageRoot, "..", "..");
const oxlintEntryUrl = pathToFileURL(resolve(packageRoot, "dist", "oxlint", "index.js")).href;
const oxfmtEntryUrl = pathToFileURL(resolve(packageRoot, "dist", "oxfmt", "index.js")).href;
const cliBinPath = resolve(packageRoot, "bin", "voloux-quality.mjs");
const tscBinPath = resolve(workspaceRoot, "node_modules", ".bin", "tsc");
const tsconfigDir = resolve(packageRoot, "tsconfig");
const nodeTypesDir = resolve(packageRoot, "node_modules", "@types");

interface CommandResult {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly output: string;
}

function runQualityCli(cwd: string, args: readonly string[]): CommandResult {
  const result = spawnSync(execPath, [cliBinPath, ...args], { cwd, encoding: "utf8" });
  const stdout = result.stdout;
  const stderr = result.stderr;
  return { status: result.status ?? 1, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function runTsc(cwd: string, args: readonly string[]): CommandResult {
  const result = spawnSync(tscBinPath, [...args], { cwd, encoding: "utf8" });
  const stdout = result.stdout;
  const stderr = result.stderr;
  return { status: result.status ?? 1, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function createFixtureDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), `voloux-quality-${prefix}-`));
}

function writeFiles(rootDir: string, files: Record<string, string>): void {
  for (const [relativePath, content] of Object.entries(files)) {
    const fullPath = join(rootDir, relativePath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf8");
  }
}

function createBaseTsconfig(extraCompilerOptions: Record<string, unknown> = {}): string {
  return JSON.stringify(
    {
      compilerOptions: {
        target: "es2024",
        module: "nodenext",
        moduleResolution: "nodenext",
        moduleDetection: "force",
        isolatedModules: true,
        verbatimModuleSyntax: true,
        erasableSyntaxOnly: true,
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: true,
        noEmit: true,
        ...extraCompilerOptions,
      },
      include: ["src"],
    },
    null,
    2,
  );
}

const jsxRuntimeDeclaration = `declare module "react/jsx-runtime" {
  export function jsx(type: unknown, props: unknown): JSX.Element;
  export function jsxs(type: unknown, props: unknown): JSX.Element;
  export const Fragment: unique symbol;
}
declare namespace JSX {
  interface Element {
    readonly kind: "element";
  }
  interface IntrinsicElements {
    section: { readonly children?: unknown };
    button: { readonly type?: "button"; readonly children?: unknown };
    div: { readonly children?: unknown };
  }
}
`;

await describe("@voloux/quality end-to-end enforcement", async () => {
  await it("enforces recommended preset by default without imposing file-layout or MVC conventions", () => {
    const dir = createFixtureDir("recommended");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-recommended", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base" });\n`,
        "src/user-service.ts": `export interface UserProfile {
  readonly id: string;
  readonly name: string;
  readonly role: "admin" | "member";
}

export function describeUser(user: UserProfile | null): string {
  if (user === null) {
    return "anonymous";
  }

  switch (user.role) {
    case "admin": {
      return \`admin:\${user.name}\`;
    }
    case "member": {
      return \`member:\${user.name}\`;
    }
  }
}

export async function loadGreeting(user: UserProfile): Promise<string> {
  const label = await Promise.resolve(describeUser(user));
  return label;
}
`,
        "src/index.ts": `export { describeUser, loadGreeting } from "./user-service.js";
export type { UserProfile } from "./user-service.js";
`,
      });

      const cleanResult = runQualityCli(dir, ["lint", "src/user-service.ts", "src/index.ts"]);
      assert.equal(cleanResult.status, 0, cleanResult.output);

      writeFiles(dir, {
        "src/bad-module.ts": `import { readFile } from "node:fs/promises";

export enum Status {
  Active = "active",
  Idle = "idle",
}

export interface IUserRecord {
  readonly id: string;
}

export class SampleService {
  constructor(public readonly id: string) {}
}

export async function runBadCode(input: any, flag: string, kind: "a" | "b"): Promise<void> {
  void readFile;
  const parsed = {} as IUserRecord;
  void parsed;

  if (flag) {
    console.log(input);
  }

  switch (kind) {
    case "a": {
      break;
    }
  }

  Promise.resolve("unhandled");

  if (typeof globalThis === "object") {
    void window;
    void process;
  }

  throw "string-error";
}

export * from "./user-service.js";
export default SampleService;
`,
      });

      const badResult = runQualityCli(dir, ["lint", "src/bad-module.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid universal module to fail linting");

      const expectedRules = [
        "voloux(no-enum)",
        "voloux(naming-convention)",
        "import(no-nodejs-modules)",
        "no-restricted-globals",
        "typescript(no-floating-promises)",
        "typescript(no-explicit-any)",
        "typescript(consistent-type-assertions)",
        "typescript(switch-exhaustiveness-check)",
        "typescript(strict-boolean-expressions)",
        "typescript(only-throw-error)",
        "import(no-default-export)",
        "oxc(no-barrel-file)",
        "typescript(parameter-properties)",
      ];

      for (const rule of expectedRules) {
        assert.ok(
          badResult.output.includes(rule),
          `Expected diagnostic for ${rule}, got:\n${badResult.output}`,
        );
      }

      assert.ok(
        !badResult.output.includes("voloux(file-naming)"),
        `recommended preset must not enforce file-naming:\n${badResult.output}`,
      );
      assert.ok(
        !badResult.output.includes("voloux(single-declaration-per-file)"),
        `recommended preset must not enforce single-declaration-per-file:\n${badResult.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces strict preset file-naming, single-declaration, and export parity without MVC restrictions", () => {
    const dir = createFixtureDir("strict");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-strict", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base", preset: "strict" });\n`,
        // Valid in strict preset even though it lives in models/ without *Model suffix and imports controllers/
        "src/controllers/session_helper.ts": `export function sessionHelper(): string {
  return "ok";
}
`,
        "src/models/session_reader.ts": `import { sessionHelper } from "../controllers/session_helper.js";

export function sessionReader(): string {
  return sessionHelper();
}
`,
        // Invalid: kebab-case filename
        "src/utils/bad-kebab.ts": `export function badKebab(): number {
  return 1;
}
`,
        // Invalid: multiple declarations
        "src/utils/multi_unit.ts": `function hiddenHelper(): number {
  return 1;
}

export function multiUnit(): number {
  return hiddenHelper();
}
`,
        // Invalid: filename does not match primary export
        "src/utils/wrong_stem.ts": `export function actualExport(): number {
  return 2;
}
`,
      });

      const okResult = runQualityCli(dir, [
        "lint",
        "src/controllers/session_helper.ts",
        "src/models/session_reader.ts",
      ]);
      assert.equal(okResult.status, 0, okResult.output);

      const kebabFail = runQualityCli(dir, ["lint", "src/utils/bad-kebab.ts"]);
      assert.notEqual(kebabFail.status, 0);
      assert.ok(kebabFail.output.includes("voloux(file-naming)"), kebabFail.output);

      const multiFail = runQualityCli(dir, ["lint", "src/utils/multi_unit.ts"]);
      assert.notEqual(multiFail.status, 0);
      assert.ok(multiFail.output.includes("voloux(single-declaration-per-file)"), multiFail.output);

      const stemFail = runQualityCli(dir, ["lint", "src/utils/wrong_stem.ts"]);
      assert.notEqual(stemFail.status, 0);
      assert.ok(stemFail.output.includes("voloux(file-matches-export)"), stemFail.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces voloux preset MVC boundaries, configurable groupedContainers, bannedCatchAllStems, barrelPatterns, and .d.ts exemptions", () => {
    const dir = createFixtureDir("voloux-preset");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-voloux", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};
export default LintConfigController.create({
  target: "universal-react",
  preset: "voloux",
  architecture: {
    groupedContainers: ["src/primitives/components", "src/components"],
    barrelPatterns: ["src/domains/*.ts"],
    bannedCatchAllStems: ["kitchen_sink"],
  },
});
`,
        "src/jsx.d.ts": jsxRuntimeDeclaration,
        "src/primitives/components/action-box/types/action_box_props.ts": `export interface ActionBoxProps {
  readonly label: string;
}
`,
        "src/primitives/components/action-box/models/action_box_model.ts": `export class ActionBoxModel {
  readonly label: string;
  constructor(label: string) {
    this.label = label;
  }
}
`,
        "src/primitives/components/action-box/controllers/action_box_controller.ts": `import { ActionBoxModel } from "../models/action_box_model.js";

export class ActionBoxController {
  readonly #model: ActionBoxModel;
  constructor(label: string) {
    this.#model = new ActionBoxModel(label);
  }
  getLabel(): string {
    return this.#model.label;
  }
}
`,
        "src/primitives/components/action-box/components/ActionBox.web.tsx": `import { ActionBoxController } from "../controllers/action_box_controller.js";

import type { ActionBoxProps } from "../types/action_box_props.js";

export function ActionBox({ label }: ActionBoxProps): JSX.Element {
  const controller = new ActionBoxController(label);
  return <button type="button">{document.title}{controller.getLabel()}</button>;
}
`,
        "src/primitives/components/action-box/components/ActionBox.electron.tsx": `import { ActionBoxController } from "../controllers/action_box_controller.js";

import type { ActionBoxProps } from "../types/action_box_props.js";

export function ActionBox({ label }: ActionBoxProps): JSX.Element {
  const controller = new ActionBoxController(label);
  return <button type="button">{document.title}{controller.getLabel()}</button>;
}
`,
        "src/primitives/components/action-box/index.electron.ts": `export { ActionBox } from "./components/ActionBox.electron.js";
export { ActionBoxController } from "./controllers/action_box_controller.js";
export { ActionBoxModel } from "./models/action_box_model.js";
export type { ActionBoxProps } from "./types/action_box_props.js";
`,
        "src/domains/actions.ts": `export { ActionBox } from "../primitives/components/action-box/index.electron.js";
export { ActionBoxController } from "../primitives/components/action-box/index.electron.js";
`,
        // Invalid: loose file directly inside configured container
        "src/primitives/components/LooseBox.web.tsx": `export function LooseBox(): JSX.Element {
  return <div />;
}
`,
        // Invalid: custom banned catch-all stem
        "src/utils/kitchen_sink.ts": `export function kitchenSink(): number {
  return 1;
}
`,
        // Invalid: MVC violations
        "src/primitives/components/action-box/models/bad_leak_model.ts": `import { ActionBoxController } from "../controllers/action_box_controller.js";

export class BadLeakModel {
  create(): ActionBoxController {
    return new ActionBoxController("bad");
  }
}
`,
        "src/primitives/components/action-box/controllers/bad_view_controller.ts": `import { ActionBox } from "../components/ActionBox.web.js";

export class BadViewController {
  getRef(): unknown {
    return ActionBox;
  }
}
`,
        "src/primitives/components/action-box/components/BadDirectModel.web.tsx": `import { ActionBoxModel } from "../models/action_box_model.js";

export function BadDirectModel(): JSX.Element {
  const model = new ActionBoxModel("bad");
  return <div>{model.label}</div>;
}
`,
        "src/cli/views/bad_cli_view.ts": `import { ActionBoxController } from "../../primitives/components/action-box/controllers/action_box_controller.js";

export class BadCliView {
  render(): string {
    return new ActionBoxController("x").getLabel();
  }
}
`,
      });

      const okResult = runQualityCli(dir, [
        "lint",
        "src/jsx.d.ts",
        "src/domains/actions.ts",
        "src/primitives/components/action-box/types/action_box_props.ts",
        "src/primitives/components/action-box/models/action_box_model.ts",
        "src/primitives/components/action-box/controllers/action_box_controller.ts",
        "src/primitives/components/action-box/components/ActionBox.web.tsx",
        "src/primitives/components/action-box/components/ActionBox.electron.tsx",
        "src/primitives/components/action-box/index.electron.ts",
      ]);
      assert.equal(okResult.status, 0, okResult.output);

      const looseBox = runQualityCli(dir, ["lint", "src/primitives/components/LooseBox.web.tsx"]);
      assert.notEqual(looseBox.status, 0, "Expected loose file in configured container to fail");
      assert.ok(looseBox.output.includes("voloux(folder-role-cohesion)"), looseBox.output);

      const customCatchAll = runQualityCli(dir, ["lint", "src/utils/kitchen_sink.ts"]);
      assert.notEqual(customCatchAll.status, 0, "Expected custom banned catch-all stem to fail");
      assert.ok(
        customCatchAll.output.includes("voloux(folder-role-cohesion)"),
        customCatchAll.output,
      );

      const modelLeak = runQualityCli(dir, [
        "lint",
        "src/primitives/components/action-box/models/bad_leak_model.ts",
      ]);
      assert.notEqual(modelLeak.status, 0);
      assert.ok(modelLeak.output.includes("voloux(mvc-architecture)"), modelLeak.output);

      const controllerLeak = runQualityCli(dir, [
        "lint",
        "src/primitives/components/action-box/controllers/bad_view_controller.ts",
      ]);
      assert.notEqual(controllerLeak.status, 0);
      assert.ok(controllerLeak.output.includes("voloux(mvc-architecture)"), controllerLeak.output);

      const viewDirectModel = runQualityCli(dir, [
        "lint",
        "src/primitives/components/action-box/components/BadDirectModel.web.tsx",
      ]);
      assert.notEqual(viewDirectModel.status, 0);
      assert.ok(
        viewDirectModel.output.includes("voloux(mvc-architecture)"),
        viewDirectModel.output,
      );

      const cliViewLeak = runQualityCli(dir, ["lint", "src/cli/views/bad_cli_view.ts"]);
      assert.notEqual(cliViewLeak.status, 0);
      assert.ok(cliViewLeak.output.includes("voloux(mvc-architecture)"), cliViewLeak.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces Node.js runtime rules and blocks browser globals in node preset", () => {
    const dir = createFixtureDir("node");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-node", type: "module" }),
        "tsconfig.json": createBaseTsconfig({ typeRoots: [nodeTypesDir], types: ["node"] }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "node" });\n`,
        "src/good_node.ts": `import { readFile } from "node:fs/promises";
import { env } from "node:process";

export async function readConfigPath(filePath: string): Promise<string> {
  const fallback = env.APP_CONFIG ?? filePath;
  const content = await readFile(fallback, "utf8");
  return content;
}
`,
        "src/bad_node.ts": `import { readFileSync } from "fs";

export function readBad(baseDir: string): string {
  const fullPath = __dirname + "/config.json";
  void baseDir;
  void window;
  void document;
  if (fullPath.length === 0) {
    process.exit(1);
  }
  return readFileSync(fullPath, "utf8");
}
`,
      });

      const goodResult = runQualityCli(dir, ["lint", "src/good_node.ts"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runQualityCli(dir, ["lint", "src/bad_node.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid node module to fail linting");
      for (const rule of [
        "unicorn(prefer-node-protocol)",
        "no-restricted-globals",
        "node(no-path-concat)",
        "unicorn(no-process-exit)",
      ]) {
        assert.ok(
          badResult.output.includes(rule),
          `Expected diagnostic for ${rule}, got:\n${badResult.output}`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces Web DOM rules and blocks Node built-ins/globals in web and electron-react presets", () => {
    const dir = createFixtureDir("web-electron");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-web", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "electron-react" });\n`,
        "src/jsx.d.ts": jsxRuntimeDeclaration,
        "src/DesktopCard.electron.tsx": `export function DesktopCard(): JSX.Element {
  const title = document.title;
  return <section>{title}</section>;
}
`,
        "src/bad_electron.ts": `import { readFile } from "node:fs/promises";

export function badElectronCall(): void {
  void readFile;
  void process;
  void Buffer;
  document.cookie = "session=1";
  alert("blocked");
}
`,
      });

      const goodResult = runQualityCli(dir, ["lint", "src/DesktopCard.electron.tsx"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runQualityCli(dir, ["lint", "src/bad_electron.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid electron module to fail linting");
      for (const rule of [
        "import(no-nodejs-modules)",
        "no-restricted-globals",
        "unicorn(no-document-cookie)",
        "no-alert",
      ]) {
        assert.ok(
          badResult.output.includes(rule),
          `Expected diagnostic for ${rule}, got:\n${badResult.output}`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("supports nested workspace configs with mixed presets in both directions", () => {
    const dirVolouxRoot = createFixtureDir("nested-voloux-root");
    const dirRecommendedRoot = createFixtureDir("nested-recommended-root");
    try {
      writeFiles(dirVolouxRoot, {
        "package.json": JSON.stringify({ name: "fixture-monorepo-a", type: "module" }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base", root: true, preset: "voloux" });\n`,
        "packages/web/tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
        }),
        "packages/web/oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "web", root: false, preset: "recommended" });\n`,
        "packages/web/src/view-helper.ts": `export function getTitle(): string {
  return document.title;
}

export function getOrigin(): string {
  return location.origin;
}
`,
      });

      const relaxedNested = runQualityCli(dirVolouxRoot, [
        "lint",
        "packages/web/src/view-helper.ts",
      ]);
      assert.equal(relaxedNested.status, 0, relaxedNested.output);

      writeFiles(dirRecommendedRoot, {
        "package.json": JSON.stringify({ name: "fixture-monorepo-b", type: "module" }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base", root: true, preset: "recommended" });\n`,
        "packages/strict-pkg/tsconfig.json": createBaseTsconfig(),
        "packages/strict-pkg/oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base", root: false, preset: "voloux" });\n`,
        "packages/strict-pkg/src/utils/bad-kebab.ts": `export function first(): number {
  return 1;
}

export function second(): number {
  return 2;
}
`,
      });

      const strictNested = runQualityCli(dirRecommendedRoot, [
        "lint",
        "packages/strict-pkg/src/utils/bad-kebab.ts",
      ]);
      assert.notEqual(strictNested.status, 0);
      assert.ok(strictNested.output.includes("voloux(file-naming)"), strictNested.output);
      assert.ok(
        strictNested.output.includes("voloux(single-declaration-per-file)"),
        strictNested.output,
      );
    } finally {
      rmSync(dirVolouxRoot, { recursive: true, force: true });
      rmSync(dirRecommendedRoot, { recursive: true, force: true });
    }
  });

  await it("formats deterministically with neutral defaults, internalPatterns support, lockfile ignores, and idempotence", () => {
    const customInternal = FormatConfigController.create({ internalPatterns: ["@acme/"] });
    assert.ok(
      typeof customInternal.sortImports === "object" &&
        Array.isArray(customInternal.sortImports.internalPattern),
    );
    assert.deepEqual(customInternal.sortImports.internalPattern, ["@acme/", "#/", "@/", "~/"]);
    assert.ok(!("internalPatterns" in customInternal));

    const customOverrides = FormatConfigController.create({
      ignorePatterns: ["custom-gen/**"],
      sortImports: { internalPattern: ["@custom/"] },
    });
    assert.ok(Array.isArray(customOverrides.ignorePatterns));
    for (const defaultIgnore of DEFAULT_FORMAT_IGNORES) {
      assert.ok(
        customOverrides.ignorePatterns.includes(defaultIgnore),
        `Expected default ignore ${defaultIgnore} to be preserved`,
      );
    }
    assert.ok(customOverrides.ignorePatterns.includes("package-lock.json"));
    assert.ok(customOverrides.ignorePatterns.includes("custom-gen/**"));

    const dir = createFixtureDir("format");
    try {
      writeFiles(dir, {
        "package.json": `${JSON.stringify({ name: "fixture-format", type: "module" }, null, 2)}\n`,
        "oxfmt.config.ts": `import { FormatConfigController } from ${JSON.stringify(oxfmtEntryUrl)};\n\nexport default FormatConfigController.create({ internalPatterns: ["@acme/"] });\n`,
        "package-lock.json": `{"name":"unformatted","lockfileVersion":3}\n`,
        "src/sample.ts": `import { helper } from './helper.js'
import type { Config } from './types.js'
import { readFile } from 'node:fs/promises'
import type { Stats } from 'node:fs'
import { externalFn } from 'some-pkg'
import { shared } from '@acme/core'

export const cfg = {
  b: 2,
  a: 1
}

export function run(input: Config, stats: Stats) {
  return [helper, readFile, externalFn, shared, input, stats]
}
`,
      });

      const checkBefore = runQualityCli(dir, ["format", "--check", "src/sample.ts"]);
      assert.notEqual(checkBefore.status, 0, "Expected unformatted file to fail format check");

      const formatFirst = runQualityCli(dir, ["format", "--write", "src/sample.ts"]);
      assert.equal(formatFirst.status, 0, formatFirst.output);
      const formattedOnce = readFileSync(join(dir, "src/sample.ts"), "utf8");

      const expectedPrefix = [
        'import { readFile } from "node:fs/promises";',
        "",
        'import { externalFn } from "some-pkg";',
        "",
        'import { shared } from "@acme/core";',
        "",
        'import { helper } from "./helper.js";',
        "",
        'import type { Stats } from "node:fs";',
        "",
        'import type { Config } from "./types.js";',
      ].join("\n");

      assert.ok(
        formattedOnce.startsWith(expectedPrefix),
        `Expected canonical sorted imports.\nActual:\n${formattedOnce}`,
      );
      assert.ok(
        formattedOnce.includes("export const cfg = { b: 2, a: 1 };"),
        `Expected collapsed deterministic object literal.\nActual:\n${formattedOnce}`,
      );

      const formatSecond = runQualityCli(dir, ["format", "--write", "src/sample.ts"]);
      assert.equal(formatSecond.status, 0, formatSecond.output);
      const formattedTwice = readFileSync(join(dir, "src/sample.ts"), "utf8");
      assert.equal(formattedTwice, formattedOnce, "Formatting must be idempotent");

      const checkAll = runQualityCli(dir, ["format", "--check", "."]);
      assert.equal(checkAll.status, 0, checkAll.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("runs voloux-quality check, fix, --type-check, --help, --version, and error handling end-to-end", () => {
    const dir = createFixtureDir("cli");
    try {
      const helpResult = runQualityCli(dir, ["--help"]);
      assert.equal(helpResult.status, 0, helpResult.output);
      assert.ok(helpResult.stdout.includes("Usage: voloux-quality"), helpResult.stdout);

      const versionResult = runQualityCli(dir, ["--version"]);
      assert.equal(versionResult.status, 0, versionResult.output);
      assert.equal(versionResult.stdout.trim(), "0.1.0");

      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-cli", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base" });\n`,
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/math_helper.ts": `export function addNumbers(left: number, right: number): number { return left + right }\n`,
      });

      const checkFail = runQualityCli(dir, ["check", "src/math_helper.ts"]);
      assert.notEqual(checkFail.status, 0, "Expected check to fail on unformatted file");

      const fixResult = runQualityCli(dir, ["fix", "src/math_helper.ts"]);
      assert.equal(fixResult.status, 0, fixResult.output);

      const checkPass = runQualityCli(dir, ["check", "src/math_helper.ts"]);
      assert.equal(checkPass.status, 0, checkPass.output);

      writeFiles(dir, { "src/type_error.ts": `export const count: number = "not-a-number";\n` });

      const typeCheckFail = runQualityCli(dir, ["check", "--type-check", "src/type_error.ts"]);
      assert.notEqual(typeCheckFail.status, 0, "Expected --type-check to catch TS type error");
      assert.ok(
        typeCheckFail.output.includes("TS2322") || typeCheckFail.output.includes("not assignable"),
        `Expected TypeScript type error diagnostic, got:\n${typeCheckFail.output}`,
      );

      const badFlag = runQualityCli(dir, ["check", "--unknown-flag", "src/type_error.ts"]);
      assert.notEqual(badFlag.status, 0, "Expected unsupported flag to fail cleanly");
      assert.ok(
        badFlag.output.includes('Unsupported option "--unknown-flag"'),
        `Expected actionable flag error, got:\n${badFlag.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("compiles and isolates types cleanly across all seven exported tsconfig presets", () => {
    const dir = createFixtureDir("tsconfig-presets");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ type: "module" }),
        "base-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "base.json"),
          compilerOptions: { noEmit: true },
          include: ["src"],
        }),
        "base-ok/src/index.ts": `export interface User { readonly id: string; }\nexport function greet(user: User): string { return user.id; }\n`,
        "node-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "node.json"),
          compilerOptions: { noEmit: true, typeRoots: [nodeTypesDir] },
          include: ["src"],
        }),
        "node-ok/src/index.ts": `import { readFile } from "node:fs/promises";\nimport { cwd } from "node:process";\nexport async function load(): Promise<string> { return readFile(cwd(), "utf8"); }\n`,
        "web-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "web.json"),
          include: ["src"],
        }),
        "web-ok/src/index.ts": `export function readTitle(): string { return document.title; }\n`,
        "web-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "web-react.json"),
          include: ["src"],
        }),
        "web-react-ok/src/jsx-runtime.d.ts": jsxRuntimeDeclaration,
        "web-react-ok/src/Card.tsx": `export function Card(): JSX.Element { return <section>{document.title}</section>; }\n`,
        "native-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "native-react.json"),
          include: ["src"],
        }),
        "native-react-ok/src/jsx-runtime.d.ts": jsxRuntimeDeclaration,
        "native-react-ok/src/Card.native.tsx": `export function Card(): JSX.Element { return <section>native</section>; }\n`,
        "native-react-dom-fail/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "native-react.json"),
          include: ["src"],
        }),
        "native-react-dom-fail/src/jsx-runtime.d.ts": jsxRuntimeDeclaration,
        "native-react-dom-fail/src/Card.native.tsx": `export function Card(): JSX.Element { return <section>{document.title}</section>; }\n`,
        "electron-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "electron-react.json"),
          include: ["src"],
        }),
        "electron-react-ok/src/jsx-runtime.d.ts": jsxRuntimeDeclaration,
        "electron-react-ok/src/Card.electron.tsx": `export function Card(): JSX.Element { return <section>{document.title}</section>; }\n`,
        "universal-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "universal-react.json"),
          compilerOptions: { noEmit: true },
          include: ["src"],
        }),
        "universal-react-ok/src/jsx-runtime.d.ts": jsxRuntimeDeclaration,
        "universal-react-ok/src/Card.tsx": `export function Card(): JSX.Element { return <section>universal</section>; }\n`,
      });

      for (const project of [
        "base-ok",
        "node-ok",
        "web-ok",
        "web-react-ok",
        "native-react-ok",
        "electron-react-ok",
        "universal-react-ok",
      ]) {
        const res = runTsc(join(dir, project), ["--noEmit"]);
        assert.equal(res.status, 0, `${project} failed tsc:\n${res.output}`);
      }

      const nativeDomFail = runTsc(join(dir, "native-react-dom-fail"), ["--noEmit"]);
      assert.notEqual(
        nativeDomFail.status,
        0,
        "Expected native-react preset to reject DOM global `document`",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
