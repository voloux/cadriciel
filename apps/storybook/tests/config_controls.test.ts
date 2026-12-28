import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, configSchema, validPresets } from "@voloux/ui/config";

import { volouxConfigArgTypes } from "../src/constants/voloux_config_arg_types.ts";
import { StorybookConfigController } from "../src/controllers/storybook_config_controller.ts";

import type { ConfigSchemaNode, ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";

type JsonObject = Record<string, unknown>;

const BASE_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 10 },
};

const RESOLVED_BASE = ConfigController.resolve(BASE_CONFIG);

/** Settings without a control: file metadata, not design choices. */
const METADATA_KEYS = new Set(["$schema", "version"]);

/** The resolved config folds the optional scale groups into their required siblings. */
const RESOLVED_ROOTS: Readonly<Record<string, string>> = {
  typographyScale: "typography",
  geometryScale: "geometry",
};

const TEXT_CANDIDATES: readonly unknown[] = [
  "#123456",
  "7px",
  ["Fraunces", "serif"],
  [0.1, 0.2, 0.3, 1],
  90,
  "custom",
];

interface Setting {
  readonly path: readonly string[];
  readonly node: ConfigSchemaNode;
}

interface ChangedSetting {
  readonly config: ResolvedVolouxConfig;
  readonly value: unknown;
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectSettings(node: ConfigSchemaNode, path: readonly string[] = []): readonly Setting[] {
  if (node.kind !== "object") {
    return [{ path, node }];
  }
  return Object.entries(node.properties).flatMap(([key, child]) =>
    collectSettings(child, [...path, key]),
  );
}

function readPath(source: unknown, path: readonly string[]): unknown {
  let current = source;
  for (const key of path) {
    current = isRecord(current) ? current[key] : undefined;
  }
  return current;
}

function readResolved(config: ResolvedVolouxConfig, path: readonly string[]): unknown {
  const [root = "", ...rest] = path;
  return readPath(config, [RESOLVED_ROOTS[root] ?? root, ...rest]);
}

/** Sets one setting. A spring is only valid as a whole, so its other values are filled in. */
function withSetting(path: readonly string[], value: unknown): unknown {
  const parentPath = path.slice(0, -1);
  const siblings = path[1] === "springs" ? readResolved(RESOLVED_BASE, parentPath) : {};
  let patch: unknown = { ...(isRecord(siblings) ? siblings : {}), [path.at(-1) ?? ""]: value };
  for (let depth = parentPath.length; depth > 0; depth -= 1) {
    const existing = readPath(BASE_CONFIG, path.slice(0, depth));
    const merged = { ...(isRecord(existing) ? existing : {}), ...(isRecord(patch) ? patch : {}) };
    patch = { [path[depth - 1] ?? ""]: merged };
  }
  return { ...BASE_CONFIG, ...(isRecord(patch) ? patch : {}) };
}

function listCandidates(node: ConfigSchemaNode, current: unknown): readonly unknown[] {
  if (node.kind === "enum") {
    return node.values;
  }
  if (node.kind === "boolean") {
    return [current !== true];
  }
  if (node.kind === "number") {
    return [Number(current) * 1.05, Number(current) * 0.95, node.min, node.max];
  }
  return TEXT_CANDIDATES;
}

/** A valid config that differs from the base in this setting. */
function changeSetting({ path, node }: Setting): ChangedSetting {
  const current = readResolved(RESOLVED_BASE, path);
  for (const candidate of listCandidates(node, current)) {
    const validation = ConfigController.validate(withSetting(path, candidate));
    if (validation.ok) {
      const value = readResolved(validation.config, path);
      if (JSON.stringify(value) !== JSON.stringify(current)) {
        return { config: validation.config, value };
      }
    }
  }
  assert.fail(`No valid alternative value for ${path.join(".")}`);
}

function toControls(config: ResolvedVolouxConfig): JsonObject {
  return { ...StorybookConfigController.toFlatControls(config) };
}

function readArgType(name: string): JsonObject | undefined {
  const argType: unknown = Object.entries(volouxConfigArgTypes).find(([key]) => key === name)?.[1];
  return isRecord(argType) ? argType : undefined;
}

function findOptionProblems(name: string, node: ConfigSchemaNode): readonly string[] {
  if (node.kind !== "enum") {
    return [];
  }
  const options = readArgType(name)?.options;
  const offered = Array.isArray(options) ? options.map(String).toSorted() : [];
  const accepted = node.values.map(String).toSorted();
  return JSON.stringify(offered) === JSON.stringify(accepted)
    ? []
    : [`${name} offers ${offered.join(", ")} instead of ${accepted.join(", ")}`];
}

function findRangeProblems(
  name: string,
  node: ConfigSchemaNode,
  presetControls: readonly JsonObject[],
): readonly string[] {
  if (node.kind !== "number") {
    return [];
  }
  const control = readArgType(name)?.control;
  const lowest = node.min ?? -Infinity;
  const highest = node.max ?? Infinity;
  const min = isRecord(control) && typeof control.min === "number" ? control.min : lowest;
  const max = isRecord(control) && typeof control.max === "number" ? control.max : highest;
  const hidden = presetControls
    .map((controls) => controls[name])
    .filter((value) => typeof value === "number" && (value < min || value > max));
  return [
    ...(min < lowest || max > highest ? [`${name} allows values that the schema rejects`] : []),
    ...(hidden.length > 0 ? [`${name} cannot show the preset value ${String(hidden[0])}`] : []),
  ];
}

const settings = collectSettings(configSchema).filter(
  ({ path }) => !METADATA_KEYS.has(path[0] ?? ""),
);

await describe("Storybook config controls", async () => {
  await it("keeps every config setting when it goes through the controls", () => {
    const lost: string[] = [];
    for (const setting of settings) {
      const changed = changeSetting(setting);
      const restored = StorybookConfigController.fromFlatControls(
        StorybookConfigController.toFlatControls(changed.config),
      );
      const value = readResolved(ConfigController.resolve(restored), setting.path);
      if (JSON.stringify(value) !== JSON.stringify(changed.value)) {
        lost.push(setting.path.join("."));
      }
    }
    assert.deepEqual(lost, []);
  });

  await it("offers the values that the schema accepts and the presets use", () => {
    const baseControls = toControls(RESOLVED_BASE);
    const presetControls = validPresets.map((preset) =>
      toControls(ConfigController.resolve({ ...BASE_CONFIG, preset })),
    );
    const problems: string[] = [];
    for (const setting of settings) {
      const controls = toControls(changeSetting(setting).config);
      const names = Object.keys(controls).filter(
        (name) => JSON.stringify(controls[name]) !== JSON.stringify(baseControls[name]),
      );
      problems.push(
        ...names
          .filter((name) => readArgType(name) === undefined)
          .map((name) => `${name} has no control`),
      );
      const [name] = names;
      if (names.length === 1 && name !== undefined) {
        problems.push(
          ...findOptionProblems(name, setting.node),
          ...findRangeProblems(name, setting.node, presetControls),
        );
      }
    }
    assert.deepEqual(problems, []);
  });
});
