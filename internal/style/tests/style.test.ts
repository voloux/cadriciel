import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { execPath } from "node:process";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { DEFAULT_FORMAT_IGNORES, FormatConfigController } from "../dist/oxfmt.js";

const testsDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(testsDir, "..");
const workspaceRoot = resolve(packageRoot, "..", "..");
const oxlintEntryUrl = pathToFileURL(resolve(packageRoot, "dist", "oxlint.js")).href;
const oxfmtEntryUrl = pathToFileURL(resolve(packageRoot, "dist", "oxfmt.js")).href;
const cliBinPath = resolve(packageRoot, "bin", "voloux-style.mjs");
const tscBinPath = resolve(workspaceRoot, "node_modules", ".bin", "tsc");
const tsconfigDir = resolve(packageRoot, "tsconfig");

interface CommandResult {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly output: string;
}

function runStyleCli(cwd: string, args: readonly string[]): CommandResult {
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
  return mkdtempSync(join(tmpdir(), `voloux-style-${prefix}-`));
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

await describe("@voloux/style end-to-end enforcement", async () => {
  await it("passes clean universal TypeScript and catches strict style, type-aware, and custom rules", () => {
    const dir = createFixtureDir("base");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-base", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base" });\n`,
        "src/good_module.ts": `export interface UserProfile {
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
      });

      const cleanResult = runStyleCli(dir, ["lint", "src/good_module.ts"]);
      assert.equal(cleanResult.status, 0, cleanResult.output);

      writeFiles(dir, {
        "src/BadFileName.ts": `import { readFile } from "node:fs/promises";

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

export * from "./good_module.js";
export default SampleService;
`,
      });

      const badResult = runStyleCli(dir, ["lint", "src/BadFileName.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid universal module to fail linting");

      const expectedRules = [
        "voloux(no-enum)",
        "voloux(naming-convention)",
        "voloux(file-naming)",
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
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces Node.js runtime rules and blocks browser globals in node preset", () => {
    const dir = createFixtureDir("node");
    try {
      const nodeTypesDir = resolve(workspaceRoot, "internal", "style", "node_modules", "@types");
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

      const goodResult = runStyleCli(dir, ["lint", "src/good_node.ts"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad_node.ts"]);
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
        "src/jsx.d.ts": `declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    section: { readonly children?: unknown };
  }
}
`,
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

      const goodResult = runStyleCli(dir, ["lint", "src/DesktopCard.electron.tsx"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad_electron.ts"]);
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

  await it("supports nested workspace configs without duplicate plugin registration errors", () => {
    const dir = createFixtureDir("nested");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-monorepo", type: "module" }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base", root: true });\n`,
        "packages/web/tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
        }),
        "packages/web/oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "web", root: false });\n`,
        "packages/web/src/view_helper.ts": `export function getTitle(): string {
  return document.title;
}
`,
      });

      const result = runStyleCli(dir, ["lint", "packages/web/src/view_helper.ts"]);
      assert.equal(result.status, 0, result.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("formats deterministically, sorts imports canonically, and is idempotent", () => {
    const dir = createFixtureDir("format");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-format", type: "module" }),
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/sample.ts": `import { helper } from './helper.js'
import type { Config } from './types.js'
import { readFile } from 'node:fs/promises'
import type { Stats } from 'node:fs'
import { externalFn } from 'some-pkg'
import { shared } from '@voloux/core'

export const cfg = {
  b: 2,
  a: 1
}

export function run(input: Config, stats: Stats) {
  return [helper, readFile, externalFn, shared, input, stats]
}
`,
      });

      const checkBefore = runStyleCli(dir, ["format", "--check", "src/sample.ts"]);
      assert.notEqual(checkBefore.status, 0, "Expected unformatted file to fail format check");

      const formatFirst = runStyleCli(dir, ["format", "--write", "src/sample.ts"]);
      assert.equal(formatFirst.status, 0, formatFirst.output);
      const formattedOnce = readFileSync(join(dir, "src/sample.ts"), "utf8");

      const expectedPrefix = [
        'import { readFile } from "node:fs/promises";',
        "",
        'import { externalFn } from "some-pkg";',
        "",
        'import { shared } from "@voloux/core";',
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

      const formatSecond = runStyleCli(dir, ["format", "--write", "src/sample.ts"]);
      assert.equal(formatSecond.status, 0, formatSecond.output);
      const formattedTwice = readFileSync(join(dir, "src/sample.ts"), "utf8");
      assert.equal(formattedTwice, formattedOnce, "Formatting must be idempotent");

      const checkAfter = runStyleCli(dir, ["format", "--check", "src/sample.ts"]);
      assert.equal(checkAfter.status, 0, checkAfter.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("runs voloux-style check and fix end-to-end with accurate exit codes", () => {
    const dir = createFixtureDir("cli");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-cli", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base" });\n`,
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/math_helper.ts": `export function addNumbers(left: number, right: number): number { return left + right }\n`,
      });

      const checkFail = runStyleCli(dir, ["check", "src/math_helper.ts"]);
      assert.notEqual(checkFail.status, 0, "Expected check to fail on unformatted file");

      const fixResult = runStyleCli(dir, ["fix", "src/math_helper.ts"]);
      assert.equal(fixResult.status, 0, fixResult.output);

      const checkPass = runStyleCli(dir, ["check", "src/math_helper.ts"]);
      assert.equal(checkPass.status, 0, checkPass.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("deep-merges FormatConfigController overrides and supports check --type-check CLI flag", () => {
    const customFormat = FormatConfigController.create({
      ignorePatterns: ["custom-gen/**"],
      sortImports: { internalPattern: ["@custom/"] },
    });

    assert.ok(Array.isArray(customFormat.ignorePatterns));
    for (const defaultIgnore of DEFAULT_FORMAT_IGNORES) {
      assert.ok(
        customFormat.ignorePatterns.includes(defaultIgnore),
        `Expected default ignore ${defaultIgnore} to be preserved`,
      );
    }
    assert.ok(customFormat.ignorePatterns.includes("custom-gen/**"));

    const dir = createFixtureDir("type-check");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-type-check", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "base" });\n`,
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/type_error.ts": `export const count: number = "not-a-number";\n`,
      });

      const typeCheckFail = runStyleCli(dir, ["check", "--type-check", "src/type_error.ts"]);
      assert.notEqual(typeCheckFail.status, 0, "Expected --type-check to catch TS type error");
      assert.ok(
        typeCheckFail.output.includes("TS2322") || typeCheckFail.output.includes("not assignable"),
        `Expected TypeScript type error diagnostic, got:\n${typeCheckFail.output}`,
      );

      const badFlag = runStyleCli(dir, ["check", "--unknown-flag", "src/type_error.ts"]);
      assert.notEqual(badFlag.status, 0, "Expected unsupported flag to fail cleanly");
      assert.ok(
        badFlag.output.includes('Unsupported option "--unknown-flag"'),
        `Expected actionable flag error, got:\n${badFlag.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("compiles and isolates types cleanly across all exported tsconfig presets including electron-react", () => {
    const dir = createFixtureDir("tsconfig-presets");
    try {
      const nodeTypesDir = resolve(workspaceRoot, "internal", "style", "node_modules", "@types");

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
        "electron-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "electron-react.json"),
          include: ["src"],
        }),
        "electron-react-ok/src/jsx-runtime.d.ts": `declare module "react/jsx-runtime" {
  export function jsx(type: unknown, props: unknown): JSX.Element;
  export function jsxs(type: unknown, props: unknown): JSX.Element;
  export const Fragment: unique symbol;
}
declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    section: { readonly children?: unknown };
  }
}
`,
        "electron-react-ok/src/Card.electron.tsx": `export function Card(): JSX.Element { return <section>{document.title}</section>; }\n`,
      });

      assert.equal(runTsc(join(dir, "base-ok"), ["--noEmit"]).status, 0);
      assert.equal(runTsc(join(dir, "node-ok"), ["--noEmit"]).status, 0);
      const electronOk = runTsc(join(dir, "electron-react-ok"), ["--noEmit"]);
      assert.equal(electronOk.status, 0, electronOk.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces strictArchitecture: single-declaration-per-file, PascalCase/snake_case naming, grouped folders, and MVC boundaries", () => {
    const dir = createFixtureDir("strict-arch");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-arch", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { LintConfigController } from ${JSON.stringify(oxlintEntryUrl)};\nexport default LintConfigController.create({ target: "universal-react", strictArchitecture: true });\n`,
        "src/jsx.d.ts": `declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    button: { readonly type?: "button"; readonly children?: unknown };
    div: { readonly children?: unknown };
  }
}
`,
        // Valid MVC module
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
        // Invalid: unexported second declaration
        "src/utils/unexported_helper.ts": `function hiddenHelper(): number {
  return 1;
}

export function unexportedHelper(): number {
  return hiddenHelper();
}
`,
        // Invalid: kebab-case non-component file
        "src/utils/bad-kebab.ts": `export function badKebab(): number {
  return 1;
}
`,
        // Invalid: non-PascalCase component file
        "src/primitives/components/action-box/components/bad_comp.tsx": `export function BadComp(): JSX.Element {
  return <div />;
}
`,
        // Invalid: loose file directly inside primitives/components/
        "src/primitives/components/LooseBox.web.tsx": `export function LooseBox(): JSX.Element {
  return <div />;
}
`,
        // Invalid: MVC violation (Model importing Controller)
        "src/primitives/components/action-box/models/bad_leak_model.ts": `import { ActionBoxController } from "../controllers/action_box_controller.js";

export class BadLeakModel {
  create(): ActionBoxController {
    return new ActionBoxController("bad");
  }
}
`,
        // Invalid: MVC violation (Controller importing View)
        "src/primitives/components/action-box/controllers/bad_view_controller.ts": `import { ActionBox } from "../components/ActionBox.web.js";

export class BadViewController {
  getRef(): unknown {
    return ActionBox;
  }
}
`,
        // Invalid: MVC violation (Component view value-importing Model)
        "src/primitives/components/action-box/components/BadDirectModel.web.tsx": `import { ActionBoxModel } from "../models/action_box_model.js";

export function BadDirectModel(): JSX.Element {
  const model = new ActionBoxModel("bad");
  return <div>{model.label}</div>;
}
`,
        // Invalid: MVC violation (Non-UI view importing Controller)
        "src/cli/views/bad_cli_view.ts": `import { ActionBoxController } from "../../primitives/components/action-box/controllers/action_box_controller.js";

export class BadCliView {
  render(): string {
    return new ActionBoxController("x").getLabel();
  }
}
`,
      });

      const okResult = runStyleCli(dir, [
        "lint",
        "src/primitives/components/action-box/types/action_box_props.ts",
        "src/primitives/components/action-box/models/action_box_model.ts",
        "src/primitives/components/action-box/controllers/action_box_controller.ts",
        "src/primitives/components/action-box/components/ActionBox.web.tsx",
        "src/primitives/components/action-box/components/ActionBox.electron.tsx",
        "src/primitives/components/action-box/index.electron.ts",
      ]);
      assert.equal(okResult.status, 0, okResult.output);

      const multiDecl = runStyleCli(dir, ["lint", "src/utils/unexported_helper.ts"]);
      assert.notEqual(multiDecl.status, 0, "Expected unexported second declaration to fail");
      assert.ok(multiDecl.output.includes("voloux(single-declaration-per-file)"), multiDecl.output);

      const badKebab = runStyleCli(dir, ["lint", "src/utils/bad-kebab.ts"]);
      assert.notEqual(badKebab.status, 0, "Expected kebab-case .ts filename to fail");
      assert.ok(badKebab.output.includes("voloux(file-naming)"), badKebab.output);

      const badComp = runStyleCli(dir, [
        "lint",
        "src/primitives/components/action-box/components/bad_comp.tsx",
      ]);
      assert.notEqual(badComp.status, 0, "Expected snake_case .tsx component filename to fail");
      assert.ok(badComp.output.includes("voloux(file-naming)"), badComp.output);

      const looseBox = runStyleCli(dir, ["lint", "src/primitives/components/LooseBox.web.tsx"]);
      assert.notEqual(looseBox.status, 0, "Expected loose file in primitives/components/ to fail");
      assert.ok(looseBox.output.includes("voloux(folder-role-cohesion)"), looseBox.output);

      const modelLeak = runStyleCli(dir, [
        "lint",
        "src/primitives/components/action-box/models/bad_leak_model.ts",
      ]);
      assert.notEqual(modelLeak.status, 0, "Expected Model->Controller import to fail");
      assert.ok(modelLeak.output.includes("voloux(mvc-architecture)"), modelLeak.output);

      const controllerLeak = runStyleCli(dir, [
        "lint",
        "src/primitives/components/action-box/controllers/bad_view_controller.ts",
      ]);
      assert.notEqual(controllerLeak.status, 0, "Expected Controller->Component import to fail");
      assert.ok(controllerLeak.output.includes("voloux(mvc-architecture)"), controllerLeak.output);

      const viewDirectModel = runStyleCli(dir, [
        "lint",
        "src/primitives/components/action-box/components/BadDirectModel.web.tsx",
      ]);
      assert.notEqual(viewDirectModel.status, 0, "Expected Component->Model value import to fail");
      assert.ok(
        viewDirectModel.output.includes("voloux(mvc-architecture)"),
        viewDirectModel.output,
      );

      const cliViewLeak = runStyleCli(dir, ["lint", "src/cli/views/bad_cli_view.ts"]);
      assert.notEqual(cliViewLeak.status, 0, "Expected View->Controller import to fail");
      assert.ok(cliViewLeak.output.includes("voloux(mvc-architecture)"), cliViewLeak.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
