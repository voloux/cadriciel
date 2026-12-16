import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { configSchema, resolveConfig, validateConfig, validPresets } from "@voloux/ui/config";

import { builderBrandThemes } from "../src/constants/builder-brand-themes.ts";
import { configControlCatalog } from "../src/constants/config-control-catalog.ts";
import { defaultBuilderConfig } from "../src/constants/default-builder-config.ts";
import { applyPresetToConfig } from "../src/utils/apply-preset-to-config.ts";
import { collectSchemaLeafPaths } from "../src/utils/collect-schema-leaf-paths.ts";
import { getConfigPathValue } from "../src/utils/get-config-path-value.ts";
import { materializeFullConfig } from "../src/utils/materialize-full-config.ts";
import { parseImportedConfigJson } from "../src/utils/parse-imported-config-json.ts";
import { setConfigPathValue } from "../src/utils/set-config-path-value.ts";
import { unsetConfigPathValue } from "../src/utils/unset-config-path-value.ts";

const testsDir = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(testsDir, "..");
const componentsDir = resolve(appRoot, "src", "components");
const uiComponentsDir = resolve(appRoot, "..", "..", "packages", "ui", "src", "components");

function slugToPascalCase(slug: string): string {
  return slug
    .split("-")
    .map((segment) =>
      segment.length > 0 ? `${segment[0]?.toUpperCase() ?? ""}${segment.slice(1)}` : "",
    )
    .join("");
}

await describe("@voloux/ui-builder complete 126-component and 100% config schema coverage", async () => {
  await it("imports and renders every single one of the 126 components in @voloux/ui", () => {
    const componentNames = readdirSync(uiComponentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => slugToPascalCase(entry.name))
      .toSorted();

    assert.equal(componentNames.length, 126);

    const builderComponentFiles = readdirSync(componentsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".tsx"))
      .map((entry) => readFileSync(resolve(componentsDir, entry.name), "utf8"))
      .join("\n");

    const missingRendered: string[] = [];
    const missingImported: string[] = [];

    for (const name of componentNames) {
      const renderPattern = new RegExp(`<${name}(?:[\\s/>]|<)`);
      const importPattern = new RegExp(`\\b${name}\\b`);
      if (!renderPattern.test(builderComponentFiles)) {
        missingRendered.push(name);
      }
      if (!importPattern.test(builderComponentFiles)) {
        missingImported.push(name);
      }
    }

    assert.deepEqual(
      missingRendered,
      [],
      `Expected every @voloux/ui component to be rendered in apps/ui-builder/src/components/, missing: ${missingRendered.join(", ")}`,
    );
    assert.deepEqual(missingImported, []);
  });

  await it("exposes a left-panel control for 100% of editable configSchema leaf paths", () => {
    const schemaLeafPaths = collectSchemaLeafPaths(configSchema)
      .filter((path) => path !== "$schema" && path !== "version")
      .toSorted();

    const catalogPaths = configControlCatalog.map((item) => item.path);
    const uniqueCatalogPaths = [...new Set(catalogPaths)].toSorted();

    assert.equal(
      catalogPaths.length,
      uniqueCatalogPaths.length,
      "Expected no duplicate paths in configControlCatalog",
    );

    const missingInCatalog = schemaLeafPaths.filter((path) => !uniqueCatalogPaths.includes(path));
    const unknownInCatalog = uniqueCatalogPaths.filter((path) => !schemaLeafPaths.includes(path));

    assert.deepEqual(
      missingInCatalog,
      [],
      `Missing config controls for schema paths: ${missingInCatalog.join(", ")}`,
    );
    assert.deepEqual(
      unknownInCatalog,
      [],
      `Unknown paths in configControlCatalog: ${unknownInCatalog.join(", ")}`,
    );
  });

  await it("round-trips all 16 presets and all 10 brand themes losslessly through JSON import/export", () => {
    assert.ok(builderBrandThemes.length >= 10);

    for (const theme of builderBrandThemes) {
      const serialized = JSON.stringify(theme.config, undefined, 2);
      const imported = parseImportedConfigJson(serialized);
      assert.equal(
        imported.ok,
        true,
        `Brand theme "${theme.id}" failed import validation: ${imported.ok ? "" : imported.message}`,
      );
      assert.deepEqual(imported.config, theme.config);
    }

    for (const preset of validPresets) {
      const switched = applyPresetToConfig(defaultBuilderConfig, preset);
      const switchedValidation = validateConfig(switched);
      assert.equal(switchedValidation.ok, true, `Preset "${preset}" failed validation`);

      const resolved = resolveConfig(switched);
      const materialized = materializeFullConfig(resolved, switched.geometry.radiusBase);
      const materializedValidation = validateConfig(materialized);
      assert.equal(
        materializedValidation.ok,
        true,
        `Materialized full config for "${preset}" failed validation: ${JSON.stringify(materializedValidation.issues)}`,
      );

      const reResolved = resolveConfig(materialized);
      assert.equal(reResolved.geometry.radiusBase, resolved.geometry.radiusBase);
      assert.equal(reResolved.geometry.radiusMultiplier, resolved.geometry.radiusMultiplier);
      assert.deepEqual(reResolved.surface, resolved.surface);
      assert.deepEqual(reResolved.motion, resolved.motion);
      assert.deepEqual(reResolved.interaction, resolved.interaction);
      assert.deepEqual(reResolved.layout, resolved.layout);
      assert.deepEqual(reResolved.icons, resolved.icons);
      assert.deepEqual(reResolved.defaults, resolved.defaults);
    }
  });

  await it("mutates, unsets, and preserves deep schema overrides including springs, scheme pairs, roles, and card tier", () => {
    let next = defaultBuilderConfig;
    next = setConfigPathValue(next, "color.brand.dark", "#FFFFFF");
    next = setConfigPathValue(next, "color.surface.dark", "#0A0A0A");
    next = setConfigPathValue(next, "color.surfaceRecessed.dark", "#111111");
    next = setConfigPathValue(next, "color.foreground.light", "#0F172A");
    next = setConfigPathValue(next, "color.border.dark", "#2E2E2E");
    next = setConfigPathValue(next, "typographyScale.roles.heading", "serif");
    next = setConfigPathValue(next, "typographyScale.headingLetterSpacing", -0.025);
    next = setConfigPathValue(next, "defaults.card.tier", "recessed");
    next = setConfigPathValue(next, "motion.springs.micro.stiffness", 520);

    assert.equal(getConfigPathValue(next, "color.brand.dark"), "#FFFFFF");
    assert.equal(getConfigPathValue(next, "color.surface.dark"), "#0A0A0A");
    assert.equal(getConfigPathValue(next, "color.surfaceRecessed.dark"), "#111111");
    assert.equal(getConfigPathValue(next, "color.foreground.light"), "#0F172A");
    assert.equal(getConfigPathValue(next, "color.border.dark"), "#2E2E2E");
    assert.equal(getConfigPathValue(next, "typographyScale.roles.heading"), "serif");
    assert.equal(getConfigPathValue(next, "typographyScale.headingLetterSpacing"), -0.025);
    assert.equal(getConfigPathValue(next, "defaults.card.tier"), "recessed");
    assert.equal(getConfigPathValue(next, "motion.springs.micro.stiffness"), 520);

    const validation = validateConfig(next);
    assert.equal(
      validation.ok,
      true,
      `Expected mutated config to be valid, got: ${JSON.stringify(validation.issues)}`,
    );

    const imported = parseImportedConfigJson(JSON.stringify(next));
    assert.equal(imported.ok, true);
    assert.deepEqual(imported.config, next);

    const cleared = unsetConfigPathValue(next, "defaults.card.tier");
    assert.equal(getConfigPathValue(cleared, "defaults.card.tier"), undefined);
    assert.equal(cleared.defaults, undefined);
  });

  await it("rejects malformed JSON and invalid Voloux configs with JSON Pointer issues", () => {
    const malformed = parseImportedConfigJson("{ not valid json");
    assert.equal(malformed.ok, false);

    const unknownKey = parseImportedConfigJson(
      JSON.stringify({ ...defaultBuilderConfig, unknownExtraAxis: true }),
    );
    assert.equal(unknownKey.ok, false);
    assert.ok(unknownKey.issues.length > 0);
    assert.ok(unknownKey.issues.some((issue) => issue.path.includes("unknownExtraAxis")));

    const outOfRange = parseImportedConfigJson(
      JSON.stringify({
        ...defaultBuilderConfig,
        typography: { ...defaultBuilderConfig.typography, baseSize: 99 },
      }),
    );
    assert.equal(outOfRange.ok, false);
    assert.ok(outOfRange.issues.some((issue) => issue.path.includes("baseSize")));
  });
});
