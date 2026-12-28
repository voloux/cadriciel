import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const testsDir = dirname(fileURLToPath(import.meta.url));
const srcRoot = resolve(testsDir, "..", "src");

function listChildDirs(relPath: string): readonly string[] {
  const dir = join(srcRoot, relPath);
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "tests")
    .map((entry) => join(dir, entry.name))
    .toSorted();
}

function collectAllElementFolders(): readonly string[] {
  const topLevelSubsystems = [
    "cli",
    "config",
    "core",
    "domains",
    "hooks",
    "i18n",
    "motion",
    "primitives",
    "shared",
    "surface",
    "testing",
    "tokens",
  ].map((name) => join(srcRoot, name));

  return [
    ...topLevelSubsystems,
    ...listChildDirs("components"),
    ...listChildDirs("hooks"),
    ...listChildDirs("motion/hooks"),
    ...listChildDirs("motion/components"),
    ...listChildDirs("surface/hooks"),
    ...listChildDirs("surface/components"),
    ...listChildDirs("primitives/hooks"),
    ...listChildDirs("primitives/components"),
    ...listChildDirs("i18n/hooks"),
    ...listChildDirs("i18n/components"),
    ...listChildDirs("core/mvc/hooks"),
    ...listChildDirs("core"),
    ...listChildDirs("shared/components"),
  ];
}

await describe("@voloux/ui package element test and documentation completeness", async () => {
  await it("contains a co-located tests/*.test.ts file inside every component, hook, core module, primitive, and subsystem folder", () => {
    const folders = collectAllElementFolders();
    const missingTests: string[] = [];

    for (const folder of folders) {
      const testDir = join(folder, "tests");
      if (!existsSync(testDir)) {
        missingTests.push(relative(srcRoot, folder));
        continue;
      }
      const testFiles = readdirSync(testDir).filter((name) => name.endsWith(".test.ts"));
      if (testFiles.length === 0) {
        missingTests.push(relative(srcRoot, folder));
      }
    }

    assert.deepEqual(
      missingTests,
      [],
      `Expected every element folder to contain tests/*.test.ts, missing: ${missingTests.join(", ")}`,
    );
  });

  await it("contains a non-empty README.md without placeholder casts inside every element folder", () => {
    const folders = collectAllElementFolders();
    assert.ok(
      folders.length >= 242,
      `Expected at least 242 element folders, found ${folders.length}`,
    );
    const missingReadmes: string[] = [];
    const placeholderReadmes: string[] = [];
    for (const folder of folders) {
      const readmePath = join(folder, "README.md");
      if (!existsSync(readmePath) || statSync(readmePath).size === 0) {
        missingReadmes.push(relative(srcRoot, folder));
        continue;
      }
      if (readFileSync(readmePath, "utf8").includes("as never")) {
        placeholderReadmes.push(relative(srcRoot, folder));
      }
    }
    assert.deepEqual(
      missingReadmes,
      [],
      `Expected every element folder to contain a non-empty README.md, missing: ${missingReadmes.join(", ")}`,
    );
    assert.deepEqual(
      placeholderReadmes,
      [],
      `Expected zero 'as never' placeholder snippets in READMEs, found: ${placeholderReadmes.join(", ")}`,
    );
  });

  await it("uses only language features that React Native and Safari 16 have", () => {
    const missing =
      /\.(?:toSorted|formatToParts|formatRange|fromAsync|groupBy|withResolvers)\(|structuredClone\(|\(\?<[!=]/u;
    const offenders = readdirSync(srcRoot, { recursive: true, encoding: "utf8" }).filter(
      (path) =>
        /\.tsx?$/u.test(path) &&
        !path.includes("tests") &&
        missing.test(readFileSync(join(srcRoot, path), "utf8")),
    );
    assert.deepEqual(offenders, []);
  });

  await it("lets the icons inside components follow the text size", () => {
    // Named sizes and resolved ones follow it, numbers stay as they are.
    const fixedSize = /<(?:Icon|IconSlot|Spinner|StructuralIcon)\s[^>]*?\bsize=\{\d/u;
    const offenders = readdirSync(srcRoot, { recursive: true, encoding: "utf8" }).filter(
      (path) =>
        path.endsWith(".tsx") &&
        !path.includes("tests") &&
        fixedSize.test(readFileSync(join(srcRoot, path), "utf8")),
    );
    assert.deepEqual(offenders, []);
  });

  await it("declares sideEffects: false and granular subpath exports in package.json", () => {
    const pkgPath = resolve(testsDir, "..", "package.json");
    const raw: unknown = JSON.parse(readFileSync(pkgPath, "utf8"));
    if (typeof raw !== "object" || raw === null) {
      assert.fail("Expected package.json root to be an object");
    }
    assert.equal(Reflect.get(raw, "sideEffects"), false);
    const exportsField: unknown = Reflect.get(raw, "exports");
    if (typeof exportsField !== "object" || exportsField === null) {
      assert.fail("Expected package.json exports to be an object");
    }
    for (const key of [
      ".",
      "./config",
      "./tokens",
      "./core",
      "./i18n",
      "./motion",
      "./surface",
      "./primitives",
      "./testing",
      "./forms",
      "./collections",
      "./overlays",
    ]) {
      assert.ok(
        Reflect.get(exportsField, key) !== undefined,
        `Expected subpath export "${key}" in package.json`,
      );
    }
  });
});
