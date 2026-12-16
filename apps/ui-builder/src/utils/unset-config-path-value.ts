import { collectConfigIssues } from "@voloux/ui/config";

import type { VolouxConfig } from "@voloux/ui/config";

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVolouxConfig(value: unknown): value is VolouxConfig {
  return isPlainObject(value) && collectConfigIssues(value, "full").length === 0;
}

function unsetNested(
  target: Readonly<Record<string, unknown>>,
  segments: readonly string[],
  index: number,
): Record<string, unknown> {
  const key = segments[index];
  if (key === undefined || !Object.hasOwn(target, key)) {
    return { ...target };
  }
  const next: Record<string, unknown> = {};
  for (const [entryKey, entryValue] of Object.entries(target)) {
    if (entryKey !== key) {
      next[entryKey] = entryValue;
      continue;
    }
    if (index === segments.length - 1) {
      continue;
    }
    if (isPlainObject(entryValue)) {
      const pruned = unsetNested(entryValue, segments, index + 1);
      if (Object.keys(pruned).length > 0) {
        next[entryKey] = pruned;
      }
    } else {
      next[entryKey] = entryValue;
    }
  }
  return next;
}

export function unsetConfigPathValue(config: VolouxConfig, path: string): VolouxConfig {
  const segments = path.split(".");
  const baseRecord: Record<string, unknown> = { ...config };
  const updated = unsetNested(baseRecord, segments, 0);
  return isVolouxConfig(updated) ? updated : config;
}
