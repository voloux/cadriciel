import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { execPath } from "node:process";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { DEFAULT_FORMAT_IGNORES, createFormatConfig } from "../dist/oxfmt.js";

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
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base" });\n`,
        "src/good-module.ts": `export interface UserProfile {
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

      const cleanResult = runStyleCli(dir, ["lint", "src/good-module.ts"]);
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

export * from "./good-module.js";
export default SampleService;
`,
      });

      const badResult = runStyleCli(dir, ["lint", "src/BadFileName.ts"]);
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
        "unicorn(filename-case)",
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
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "node" });\n`,
        "src/good-node.ts": `import { readFile } from "node:fs/promises";
import { env } from "node:process";

export async function readConfigPath(filePath: string): Promise<string> {
  const fallback = env.APP_CONFIG ?? filePath;
  const content = await readFile(fallback, "utf8");
  return content;
}
`,
        "src/bad-node.ts": `import { readFileSync } from "fs";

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

      const goodResult = runStyleCli(dir, ["lint", "src/good-node.ts"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad-node.ts"]);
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

  await it("enforces Web DOM rules and blocks Node built-ins/globals in web preset", () => {
    const dir = createFixtureDir("web");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-web", type: "module" }),
        "tsconfig.json": createBaseTsconfig({ lib: ["ES2024", "DOM", "DOM.Iterable"] }),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "web" });\n`,
        "src/good-web.ts": `export function attachHeadingListener(selector: string, onClick: () => void): () => void {
  const element = document.querySelector(selector);
  if (element === null) {
    return () => {};
  }

  const handler = (): void => {
    onClick();
  };

  window.addEventListener("focus", handler);
  return () => {
    window.removeEventListener("focus", handler);
  };
}
`,
        "src/bad-web.ts": `import { readFile } from "node:fs/promises";

export function badWebCall(): void {
  void readFile;
  void process;
  void Buffer;
  document.cookie = "session=1";
  alert("blocked");
}
`,
      });

      const goodResult = runStyleCli(dir, ["lint", "src/good-web.ts"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad-web.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid web module to fail linting");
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

  await it("enforces React and accessibility rules in web-react preset", () => {
    const dir = createFixtureDir("web-react");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-web-react", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "web-react" });\n`,
        "src/jsx.d.ts": `declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    section: { readonly children?: unknown };
    img: { readonly src: string; readonly alt?: string };
    ul: { readonly children?: unknown };
    li: { readonly key?: string; readonly children?: unknown };
  }
}
`,
        "src/good-card.tsx": `export interface UserCardProps {
  readonly items: readonly string[];
  readonly imageUrl: string;
}

export function UserCard({ items, imageUrl }: UserCardProps): JSX.Element {
  return (
    <section>
      <img src={imageUrl} alt="User avatar" />
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
`,
        "src/bad-card.tsx": `export interface BadCardProps {
  readonly items: readonly string[];
  readonly imageUrl: string;
}

export function BadCard({ items, imageUrl }: BadCardProps): JSX.Element {
  return (
    <section>
      <img src={imageUrl} />
      <ul>
        {items.map((item) => (
          <li>{item}</li>
        ))}
      </ul>
    </section>
  );
}
`,
      });

      const goodResult = runStyleCli(dir, ["lint", "src/good-card.tsx"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad-card.tsx"]);
      assert.notEqual(badResult.status, 0, "Expected invalid React module to fail linting");
      for (const rule of ["react(jsx-key)", "jsx-a11y(alt-text)"]) {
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
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base", root: true });\n`,
        "packages/web/tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
        }),
        "packages/web/oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "web", root: false });\n`,
        "packages/web/src/view.ts": `export function getTitle(): string {
  return document.title;
}
`,
      });

      const result = runStyleCli(dir, ["lint", "packages/web/src/view.ts"]);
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
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base" });\n`,
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/math.ts": `export function addNumbers(left: number, right: number): number { return left + right }\n`,
      });

      const checkFail = runStyleCli(dir, ["check", "src/math.ts"]);
      assert.notEqual(checkFail.status, 0, "Expected check to fail on unformatted file");

      const fixResult = runStyleCli(dir, ["fix", "src/math.ts"]);
      assert.equal(fixResult.status, 0, fixResult.output);

      const checkPass = runStyleCli(dir, ["check", "src/math.ts"]);
      assert.equal(checkPass.status, 0, checkPass.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("allows idiomatic underscore ignores, immutable map spread, type-free JSDoc, and async handlers", () => {
    const dir = createFixtureDir("idiomatic-regressions");
    try {
      const nodeTypesDir = resolve(workspaceRoot, "internal", "style", "node_modules", "@types");
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-idiomatic", type: "module" }),
        "tsconfig.json": createBaseTsconfig({ typeRoots: [nodeTypesDir], types: ["node"] }),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "node" });\n`,
        "src/idiomatic.ts": `/**
 * @typedef TaskItem
 * @property id Unique task identifier.
 * @property active Whether the task is active.
 */
export interface TaskItem {
  readonly id: string;
  readonly active: boolean;
}

export interface RouterLike {
  readonly get: (path: string, handler: (req: unknown, res: unknown) => Promise<void>) => void;
}

export function activateAll(items: readonly TaskItem[], _unusedContext: string): TaskItem[] {
  const _ignored = items.length;
  return items.map((item) => ({ ...item, active: true }));
}

export function registerHealthRoute(app: RouterLike): void {
  app.get("/health", async (_req, _res) => {
    try {
      await Promise.resolve();
    } catch {
      console.error("Health check failed");
    }
  });
}
`,
      });

      const result = runStyleCli(dir, ["lint", "src/idiomatic.ts"]);
      assert.equal(result.status, 0, result.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("catches newly added core bug rules, expanded runtime globals, cycles, and unused disables", () => {
    const dir = createFixtureDir("core-bugs");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-bugs", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base" });\n`,
        "src/cycle-a.ts": `import { fromB } from "./cycle-b.js";\nexport function fromA(): number { return fromB(); }\n`,
        "src/cycle-b.ts": `import { fromA } from "./cycle-a.js";\nexport function fromB(): number { return fromA(); }\n`,
        "src/buggy.ts": `// oxlint-disable-next-line no-console
export function checkBugs(items: readonly number[], input: number): number {
  const mapped = items.map((item) => {
    void item;
  });
  void mapped;

  const same = input === input;
  const templateBug = "hello \${input}";
  const wrapped = new String(templateBug);
  void same;
  void wrapped;

  const badPromise = new Promise<number>((resolve) => resolve(1));
  void badPromise;

  void setImmediate;
  void requestAnimationFrame;
  void self;

  let assigned = 0;
  return (assigned = input);
}
`,
      });

      const buggyResult = runStyleCli(dir, ["lint", "src/buggy.ts"]);
      assert.notEqual(buggyResult.status, 0, "Expected buggy module to fail linting");
      for (const rule of [
        "array-callback-return",
        "no-self-compare",
        "no-template-curly-in-string",
        "no-new-wrappers",
        "no-promise-executor-return",
        "no-return-assign",
        "no-restricted-globals",
        "Unused oxlint-disable directive",
      ]) {
        assert.ok(
          buggyResult.output.includes(rule),
          `Expected diagnostic containing "${rule}", got:\n${buggyResult.output}`,
        );
      }

      const cycleResult = runStyleCli(dir, ["lint", "src/cycle-a.ts", "src/cycle-b.ts"]);
      assert.notEqual(cycleResult.status, 0, "Expected circular import to fail linting");
      assert.ok(
        cycleResult.output.includes("import(no-cycle)"),
        `Expected import(no-cycle), got:\n${cycleResult.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("allows CSS side-effect imports, Node config files, and ambient .d.ts files in web packages", () => {
    const dir = createFixtureDir("web-overrides");
    try {
      const nodeTypesDir = resolve(workspaceRoot, "internal", "style", "node_modules", "@types");
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-web-overrides", type: "module" }),
        "tsconfig.json": JSON.stringify(
          {
            ...JSON.parse(
              createBaseTsconfig({
                lib: ["ES2024", "DOM", "DOM.Iterable"],
                typeRoots: [nodeTypesDir],
                types: ["node"],
              }),
            ),
            include: ["src", "vite.config.ts"],
          },
          null,
          2,
        ),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "web" });\n`,
        "vite.config.ts": `import { resolve } from "node:path";\n\nexport default {\n  root: resolve(process.cwd(), "src"),\n};\n`,
        "src/global.d.ts": `declare namespace LegacyNamespace {\n  interface IExternalApi {\n    readonly raw_key: string;\n  }\n  enum LegacyCode {\n    Ok = 0,\n  }\n}\n`,
        "src/styles.css": "body { margin: 0; }\n",
        "src/side-effect.ts": "export const ready = true;\n",
        "src/app.ts": `import "./styles.css";\n\nexport function mountApp(): string {\n  return document.title;\n}\n`,
        "src/bad-side-effect.ts": `import "./side-effect.js";\n\nexport function initApp(): string {\n  return document.title;\n}\n`,
      });

      const okResult = runStyleCli(dir, [
        "lint",
        "vite.config.ts",
        "src/global.d.ts",
        "src/app.ts",
      ]);
      assert.equal(okResult.status, 0, okResult.output);

      const badSideEffect = runStyleCli(dir, ["lint", "src/bad-side-effect.ts"]);
      assert.notEqual(badSideEffect.status, 0, "Expected non-CSS unassigned import to fail");
      assert.ok(
        badSideEffect.output.includes("import(no-unassigned-import)"),
        `Expected import(no-unassigned-import), got:\n${badSideEffect.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces exhaustive voloux/naming-convention rules including destructuring and overloads", () => {
    const dir = createFixtureDir("naming");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-naming", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base" });\n`,
        "src/valid-names.ts": `export interface Id {
  readonly value: string;
}

export interface Icon {
  readonly name: string;
}

export interface IPAddress {
  readonly octets: readonly number[];
}

export interface IOError {
  readonly code: string;
}

export const MAX_RETRIES = 3;
export const Status = { Active: "active", Idle: "idle" } as const;

export class StoreItem<T, TValue> {
  static readonly MAX_SIZE = 10;
  readonly #privateField: T;
  readonly value: TValue;

  constructor(privateField: T, value: TValue) {
    this.#privateField = privateField;
    this.value = value;
  }

  toJSON(): { readonly id: T; readonly value: TValue } {
    return { id: this.#privateField, value: this.value };
  }
}

export function extractApiKey(payload: { readonly api_key: string }): string {
  const { api_key } = payload;
  return api_key;
}
`,
        "src/invalid-names.ts": `export interface IUser {
  readonly id: string;
}

export interface bad_iface {
  readonly id: string;
}

export type bad_type = string;

export class bad_class {
  BadProp = 1;
  BadMethod(): number {
    return this.BadProp;
  }
}

export function BadPascalFn(BadParam: string, [bad_elem]: readonly string[]): string {
  const bad_const = BadParam;
  let BAD_LET = bad_elem ?? bad_const;
  const [bad_item] = [BAD_LET];
  const payload = { api_key: bad_item ?? "" };
  const { api_key: bad_alias } = payload;
  BAD_LET = bad_alias;
  return BAD_LET;
}

export function genericFn<bad_t>(value: bad_t): bad_t {
  return value;
}
`,
      });

      const validResult = runStyleCli(dir, ["lint", "src/valid-names.ts"]);
      assert.equal(validResult.status, 0, validResult.output);

      const invalidResult = runStyleCli(dir, ["lint", "src/invalid-names.ts"]);
      assert.notEqual(invalidResult.status, 0, "Expected invalid names to fail");
      for (const snippet of [
        'Interface "IUser" must not use a Hungarian "I" prefix.',
        'Interface "bad_iface" must use PascalCase.',
        'Type alias "bad_type" must use PascalCase.',
        'Class "bad_class" must use PascalCase.',
        'Class property "BadProp" must use camelCase.',
        'Class method "BadMethod" must use camelCase.',
        'Function "BadPascalFn" must use camelCase.',
        'Parameter "BadParam" must use camelCase',
        'Parameter "bad_elem" must use camelCase',
        'Constant "bad_const" must use camelCase',
        'Variable "BAD_LET" must use camelCase.',
        'Constant "bad_item" must use camelCase',
        'Constant "bad_alias" must use camelCase',
        'Type parameter "bad_t" must use PascalCase',
      ]) {
        assert.ok(
          invalidResult.output.includes(snippet),
          `Expected diagnostic "${snippet}", got:\n${invalidResult.output}`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces vitest preset rules on test files", () => {
    const dir = createFixtureDir("vitest");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-vitest", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base", vitest: true });\n`,
        "src/vitest-stub.d.ts": `declare module "vitest" {
  export function describe(name: string, fn: () => void): void;
  export interface TestFn {
    (name: string, fn: () => void): void;
    readonly only: (name: string, fn: () => void) => void;
  }
  export const it: TestFn;
  export const test: TestFn;
  export function expect(value: unknown): { readonly toBe: (expected: unknown) => void };
}
`,
        "src/good.test.ts": `import { describe, expect, it } from "vitest";

describe("math", () => {
  it("adds two numbers", () => {
    expect(1 + 1).toBe(2);
  });
});
`,
        "src/bad.test.ts": `import { describe, expect, test } from "vitest";

describe("broken", () => {
  test.only("duplicate", () => {
    expect(1).toBe(1);
  });

  test("duplicate", () => {
    const value = 2;
    void value;
  });
});
`,
      });

      const goodResult = runStyleCli(dir, ["lint", "src/good.test.ts"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad.test.ts"]);
      assert.notEqual(badResult.status, 0, "Expected invalid vitest file to fail");
      for (const rule of [
        "vitest(no-focused-tests)",
        "vitest(no-identical-title)",
        "vitest(expect-expect)",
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

  await it("supports React 19 hooks, CSS imports, and interactive accessibility rules in web-react", () => {
    const dir = createFixtureDir("react-hooks");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-react-hooks", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "web-react" });\n`,
        "src/react-stub.d.ts": `declare module "react" {
  export function useState<T>(initial: T): [T, (next: T | ((prev: T) => T)) => void];
  export function useEffect(effect: () => void, deps?: readonly unknown[]): void;
}
declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    div: { readonly onClick?: () => void; readonly children?: unknown };
    button: { readonly type: "button" | "submit" | "reset"; readonly onClick?: () => void; readonly children?: unknown };
    ul: { readonly children?: unknown };
    li: { readonly key?: string; readonly children?: unknown };
  }
}
`,
        "src/counter.css": ".counter { display: block; }\n",
        "src/good-counter.tsx": `import { useEffect, useState } from "react";

import "./counter.css";

export interface CounterProps {
  readonly label: string;
}

export function Counter({ label }: CounterProps): JSX.Element {
  const [count, setCount] = useState(0);

  useEffect(() => {
    document.title = \`\${label}: \${count}\`;
  }, [count, label]);

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setCount((prev) => prev + 1);
        }}
      >
        {label}
      </button>
    </div>
  );
}
`,
        "src/bad-counter.tsx": `import { useState } from "react";

export interface BadCounterProps {
  readonly enabled: boolean;
}

export function BadCounter({ enabled }: BadCounterProps): JSX.Element {
  if (enabled) {
    const [count, setCount] = useState(0);
    void count;
    void setCount;
  }

  return <div onClick={() => {}}>Click me</div>;
}
`,
      });

      const goodResult = runStyleCli(dir, ["lint", "src/good-counter.tsx"]);
      assert.equal(goodResult.status, 0, goodResult.output);

      const badResult = runStyleCli(dir, ["lint", "src/bad-counter.tsx"]);
      assert.notEqual(badResult.status, 0, "Expected invalid React hooks/a11y file to fail");
      for (const rule of [
        "react-hooks(rules-of-hooks)",
        "jsx-a11y(click-events-have-key-events)",
        "jsx-a11y(no-static-element-interactions)",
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

  await it("deep-merges createFormatConfig overrides and supports check --type-check CLI flag", () => {
    const customFormat = createFormatConfig({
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
    assert.ok(
      typeof customFormat.sortImports === "object" &&
        Array.isArray(customFormat.sortImports.groups) &&
        customFormat.sortImports.groups.length > 0,
      "Expected default sortImports.groups to be preserved",
    );

    const dir = createFixtureDir("type-check");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-type-check", type: "module" }),
        "tsconfig.json": createBaseTsconfig(),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "base" });\n`,
        "oxfmt.config.ts": `export { formatConfig as default } from ${JSON.stringify(oxfmtEntryUrl)};\n`,
        "src/type-error.ts": `export const count: number = "not-a-number";\n`,
      });

      const typeCheckFail = runStyleCli(dir, ["check", "--type-check", "src/type-error.ts"]);
      assert.notEqual(typeCheckFail.status, 0, "Expected --type-check to catch TS type error");
      assert.ok(
        typeCheckFail.output.includes("TS2322") || typeCheckFail.output.includes("not assignable"),
        `Expected TypeScript type error diagnostic, got:\n${typeCheckFail.output}`,
      );

      const badFlag = runStyleCli(dir, ["check", "--unknown-flag", "src/type-error.ts"]);
      assert.notEqual(badFlag.status, 0, "Expected unsupported flag to fail cleanly");
      assert.ok(
        badFlag.output.includes('Unsupported option "--unknown-flag"'),
        `Expected actionable flag error, got:\n${badFlag.output}`,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("compiles and isolates types cleanly across all exported tsconfig presets", () => {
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
        "base-bad/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "base.json"),
          compilerOptions: { noEmit: true },
          include: ["src"],
        }),
        "base-bad/src/index.ts": `export enum BadEnum { A = "a" }\nexport const leakedWindow = window;\nexport const leakedProcess = process;\n`,
        "node-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "node.json"),
          compilerOptions: { noEmit: true, typeRoots: [nodeTypesDir] },
          include: ["src"],
        }),
        "node-ok/src/index.ts": `import { readFile } from "node:fs/promises";\nimport { cwd } from "node:process";\nexport async function load(): Promise<string> { return readFile(cwd(), "utf8"); }\n`,
        "node-bad/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "node.json"),
          compilerOptions: { noEmit: true, typeRoots: [nodeTypesDir] },
          include: ["src"],
        }),
        "node-bad/src/index.ts": `export const leakedWindow = window;\n`,
        "web-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "web.json"),
          include: ["src"],
        }),
        "web-ok/src/index.ts": `export function readTitle(): string { return document.title; }\n`,
        "web-bad/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "web.json"),
          include: ["src"],
        }),
        "web-bad/src/index.ts": `export const leakedProcess = process;\n`,
        "web-react-ok/tsconfig.json": JSON.stringify({
          extends: resolve(tsconfigDir, "web-react.json"),
          include: ["src"],
        }),
        "web-react-ok/src/jsx-runtime.d.ts": `declare module "react/jsx-runtime" {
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
        "web-react-ok/src/card.tsx": `export function Card(): JSX.Element { return <section>ok</section>; }\n`,
      });

      const baseOk = runTsc(join(dir, "base-ok"), ["--noEmit"]);
      assert.equal(baseOk.status, 0, baseOk.output);
      const baseBad = runTsc(join(dir, "base-bad"), ["--noEmit"]);
      assert.notEqual(baseBad.status, 0, "Expected base.json to reject enum, window, and process");
      assert.ok(baseBad.output.includes("window"), baseBad.output);
      assert.ok(baseBad.output.includes("process"), baseBad.output);

      const nodeOk = runTsc(join(dir, "node-ok"), ["--noEmit"]);
      assert.equal(nodeOk.status, 0, nodeOk.output);
      assert.notEqual(runTsc(join(dir, "node-bad"), ["--noEmit"]).status, 0);

      const webOk = runTsc(join(dir, "web-ok"), ["--noEmit"]);
      assert.equal(webOk.status, 0, webOk.output);
      assert.notEqual(runTsc(join(dir, "web-bad"), ["--noEmit"]).status, 0);

      const reactOk = runTsc(join(dir, "web-react-ok"), ["--noEmit"]);
      assert.equal(reactOk.status, 0, reactOk.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("enforces strictArchitecture rules (single-exported-unit, file-matches-export, folder-role-cohesion)", () => {
    const dir = createFixtureDir("strict-arch");
    try {
      writeFiles(dir, {
        "package.json": JSON.stringify({ name: "fixture-arch", type: "module" }),
        "tsconfig.json": createBaseTsconfig({
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          jsx: "preserve",
        }),
        "oxlint.config.ts": `import { createLintConfig } from ${JSON.stringify(oxlintEntryUrl)};\nexport default createLintConfig({ target: "universal-react", strictArchitecture: true });\n`,
        "src/jsx.d.ts": `declare namespace JSX {
  type Element = { readonly kind: "element" };
  interface IntrinsicElements {
    button: { readonly type?: "button"; readonly children?: unknown };
    div: { readonly children?: unknown };
  }
}
`,
        "src/types/button-props.ts": `export interface ButtonProps {
  readonly label: string;
}
`,
        "src/components/button.tsx": `import type { ButtonProps } from "../types/button-props.js";

export function Button({ label }: ButtonProps): JSX.Element {
  return <div>{label}</div>;
}
`,
        "src/components/button.web.tsx": `import type { ButtonProps } from "../types/button-props.js";

export function Button({ label }: ButtonProps): JSX.Element {
  const title = document.title;
  return <button type="button">{title}{label}</button>;
}
`,
        "src/hooks/use-button-state.ts": `export function useButtonState(): boolean {
  return true;
}
`,
        "src/constants/button-size-map.ts": `export const buttonSizeMap = { sm: 32, md: 40 } as const;
`,
        "src/index.ts": `export { Button } from "./components/button.js";
export { useButtonState } from "./hooks/use-button-state.js";
export type { ButtonProps } from "./types/button-props.js";
`,
        "src/types/types.ts": `export interface BadCatchAll {
  readonly id: string;
}
`,
        "src/utils/multi-export.ts": `export function firstFn(): number {
  return 1;
}

export function secondFn(): number {
  return 2;
}
`,
        "src/utils/wrong-name.ts": `export function actualHelper(): number {
  return 1;
}
`,
        "src/hooks/not-a-hook.ts": `export function notAHook(): number {
  return 1;
}
`,
        "src/components/leaked-dom.tsx": `export function LeakedDom(): JSX.Element {
  const title = document.title;
  return <div>{title}</div>;
}
`,
      });

      const okResult = runStyleCli(dir, [
        "lint",
        "src/types/button-props.ts",
        "src/components/button.tsx",
        "src/components/button.web.tsx",
        "src/hooks/use-button-state.ts",
        "src/constants/button-size-map.ts",
        "src/index.ts",
      ]);
      assert.equal(okResult.status, 0, okResult.output);

      const catchAll = runStyleCli(dir, ["lint", "src/types/types.ts"]);
      assert.notEqual(catchAll.status, 0, "Expected catch-all filename to fail");
      assert.ok(catchAll.output.includes("voloux(folder-role-cohesion)"), catchAll.output);

      const multiExport = runStyleCli(dir, ["lint", "src/utils/multi-export.ts"]);
      assert.notEqual(multiExport.status, 0, "Expected multi-export file to fail");
      assert.ok(multiExport.output.includes("voloux(single-exported-unit)"), multiExport.output);

      const wrongName = runStyleCli(dir, ["lint", "src/utils/wrong-name.ts"]);
      assert.notEqual(wrongName.status, 0, "Expected mismatched filename to fail");
      assert.ok(wrongName.output.includes("voloux(file-matches-export)"), wrongName.output);

      const badHook = runStyleCli(dir, ["lint", "src/hooks/not-a-hook.ts"]);
      assert.notEqual(badHook.status, 0, "Expected non-hook in hooks/ to fail");
      assert.ok(badHook.output.includes("voloux(folder-role-cohesion)"), badHook.output);

      const leakedDom = runStyleCli(dir, ["lint", "src/components/leaked-dom.tsx"]);
      assert.notEqual(leakedDom.status, 0, "Expected DOM global in shared universal file to fail");
      assert.ok(leakedDom.output.includes("no-restricted-globals"), leakedDom.output);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
