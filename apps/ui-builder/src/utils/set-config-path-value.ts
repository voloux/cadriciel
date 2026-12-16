import { collectConfigIssues, resolveConfig } from "@voloux/ui/config";

import type { VolouxConfig } from "@voloux/ui/config";

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVolouxConfig(value: unknown): value is VolouxConfig {
  return isPlainObject(value) && collectConfigIssues(value, "full").length === 0;
}

function setNested(
  target: Readonly<Record<string, unknown>>,
  segments: readonly string[],
  index: number,
  value: unknown,
): Record<string, unknown> {
  const key = segments[index];
  if (key === undefined) {
    return { ...target };
  }
  if (index === segments.length - 1) {
    return { ...target, [key]: value };
  }
  const existing = target[key];
  const nextBranch = isPlainObject(existing) ? existing : {};
  return { ...target, [key]: setNested(nextBranch, segments, index + 1, value) };
}

function isSpringTier(segment: string): segment is "micro" | "standard" | "expressive" {
  return segment === "micro" || segment === "standard" || segment === "expressive";
}

function isSpringProp(segment: string): segment is "stiffness" | "damping" | "mass" {
  return segment === "stiffness" || segment === "damping" || segment === "mass";
}

export function setConfigPathValue(
  config: VolouxConfig,
  path: string,
  value: unknown,
): VolouxConfig {
  const segments = path.split(".");
  const baseRecord: Record<string, unknown> = { ...config };

  // Spring objects require all three properties (`stiffness`, `damping`, `mass`), so hydrate
  // sibling values from the active resolved config when editing any single spring field.
  if (
    segments.length === 4 &&
    segments[0] === "motion" &&
    segments[1] === "springs" &&
    segments[2] !== undefined &&
    isSpringTier(segments[2]) &&
    segments[3] !== undefined &&
    isSpringProp(segments[3]) &&
    typeof value === "number"
  ) {
    const resolvedSpring = resolveConfig(config).motion.springs[segments[2]];
    const fullSpring = { ...resolvedSpring, [segments[3]]: value };
    const updated = setNested(baseRecord, ["motion", "springs", segments[2]], 0, fullSpring);
    return isVolouxConfig(updated) ? updated : config;
  }

  const updated = setNested(baseRecord, segments, 0, value);
  return isVolouxConfig(updated) ? updated : config;
}
