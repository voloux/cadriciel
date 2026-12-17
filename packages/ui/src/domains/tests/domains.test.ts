import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import * as actions from "../../../dist/domains/actions.js";
import * as collections from "../../../dist/domains/collections.js";
import * as feedback from "../../../dist/domains/feedback.js";
import * as forms from "../../../dist/domains/forms.js";
import * as layout from "../../../dist/domains/layout.js";
import * as media from "../../../dist/domains/media.js";
import * as navigation from "../../../dist/domains/navigation.js";
import * as overlays from "../../../dist/domains/overlays.js";
import * as selection from "../../../dist/domains/selection.js";
import * as surfaces from "../../../dist/domains/surfaces.js";
import * as temporal from "../../../dist/domains/temporal.js";
import * as typography from "../../../dist/domains/typography.js";
import * as rootBarrel from "../../../dist/index.js";

const DOMAIN_BARRELS: ReadonlyArray<readonly [string, Readonly<Record<string, unknown>>]> = [
  ["actions", actions],
  ["collections", collections],
  ["feedback", feedback],
  ["forms", forms],
  ["layout", layout],
  ["media", media],
  ["navigation", navigation],
  ["overlays", overlays],
  ["selection", selection],
  ["surfaces", surfaces],
  ["temporal", temporal],
  ["typography", typography],
];

function toPascalCase(kebabName: string): string {
  return kebabName
    .split("-")
    .map((segment) => {
      const first = segment[0];
      return first === undefined ? "" : first.toUpperCase() + segment.slice(1);
    })
    .join("");
}

await describe("@voloux/ui domain barrels", async () => {
  await it("exports every domain symbol cleanly without duplicates and matches root dist/index.js", () => {
    assert.equal(DOMAIN_BARRELS.length, 12);
    const rootRecord: Readonly<Record<string, unknown>> = rootBarrel;
    const seen = new Map<string, string>();

    for (const [domainName, barrel] of DOMAIN_BARRELS) {
      const keys = Object.keys(barrel);
      assert.ok(keys.length > 0, `Domain "${domainName}" must export at least one symbol`);

      for (const exportName of keys) {
        const value = barrel[exportName];
        assert.notEqual(
          value,
          undefined,
          `Domain "${domainName}" exported undefined: ${exportName}`,
        );
        assert.equal(
          seen.has(exportName),
          false,
          `Duplicate domain export "${exportName}" in "${domainName}" and "${seen.get(exportName) ?? ""}"`,
        );
        seen.set(exportName, domainName);

        assert.equal(
          Object.hasOwn(rootRecord, exportName),
          true,
          `Domain export "${exportName}" (${domainName}) missing from root dist/index.js`,
        );
        assert.strictEqual(
          rootRecord[exportName],
          value,
          `Root dist/index.js export "${exportName}" diverges from domain "${domainName}"`,
        );
      }
    }
  });

  await it("covers every component directory in src/components with zero orphans", () => {
    const testDir = dirname(fileURLToPath(import.meta.url));
    const componentsDir = resolve(testDir, "../../components");
    const componentDirs = readdirSync(componentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted();

    const allDomainExports = new Set<string>();
    for (const [, barrel] of DOMAIN_BARRELS) {
      for (const key of Object.keys(barrel)) {
        allDomainExports.add(key);
      }
    }

    const orphans: string[] = [];
    for (const dirName of componentDirs) {
      const expectedComponent = toPascalCase(dirName);
      if (!allDomainExports.has(expectedComponent)) {
        orphans.push(`${dirName} -> ${expectedComponent}`);
      }
    }

    assert.deepEqual(
      orphans,
      [],
      `Orphaned components missing from domain barrels: ${orphans.join(", ")}`,
    );
    assert.equal(componentDirs.length, 126);
  });
});
