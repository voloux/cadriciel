import { collectConfigIssues } from "@voloux/ui/config";

import type { ConfigValidationIssue, PartialVolouxConfig, VolouxConfig } from "@voloux/ui/config";

const MAX_SANITIZE_PASSES = 6;
const MAX_REPORTED_MESSAGES = 64;
const reportedMessages = new Set<string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Out-of-range and inconsistent values have the right type and resolve without error, so the
 * provider keeps honoring them (with a warning). Every other issue marks a value that would throw
 * or yield `NaN`/`undefined` tokens downstream, so it is dropped.
 */
function isUsable(issue: ConfigValidationIssue): boolean {
  return issue.code === "out-of-range" || issue.code === "inconsistent";
}

function isAcceptedConfig(
  value: unknown,
  issues: readonly ConfigValidationIssue[],
): value is VolouxConfig | PartialVolouxConfig {
  return isRecord(value) && issues.every((issue) => isUsable(issue));
}

function reportIssues(issues: readonly ConfigValidationIssue[]): void {
  if (issues.length === 0) {
    return;
  }
  const hasDropped = issues.some((issue) => !isUsable(issue));
  const message = [
    hasDropped
      ? "[voloux] <VolouxProvider> received an invalid config. Entries marked (ignored) were dropped and the inherited or preset default was used instead:"
      : "[voloux] <VolouxProvider> received config values outside the supported range. They are still applied, but may render incorrectly:",
    ...issues.map(
      (issue) =>
        `  ${issue.path}: ${issue.message}${hasDropped && !isUsable(issue) ? " (ignored)" : ""}`,
    ),
  ].join("\n");
  if (reportedMessages.has(message)) {
    return;
  }
  if (reportedMessages.size >= MAX_REPORTED_MESSAGES) {
    reportedMessages.clear();
  }
  reportedMessages.add(message);
  if (hasDropped) {
    console.error(message);
  } else {
    console.warn(message);
  }
}

function removeAtPath(root: Record<string, unknown>, path: string): void {
  const segments = path.split("/").filter((segment) => segment !== "");
  let owner: Record<string, unknown> = root;
  let ownerOfOwner: Record<string, unknown> | null = null;
  let ownerKey = "";
  for (const segment of segments.slice(0, -1)) {
    const next = owner[segment];
    if (!isRecord(next)) {
      return;
    }
    ownerOfOwner = owner;
    ownerKey = segment;
    owner = next;
  }
  const leaf = segments.at(-1);
  if (leaf === undefined) {
    return;
  }
  if (Object.hasOwn(owner, leaf)) {
    Reflect.deleteProperty(owner, leaf);
  } else if (ownerOfOwner !== null) {
    // A missing required member (for example a spring without `damping`) invalidates the object
    // that should contain it, so drop that object and let the inherited value apply.
    Reflect.deleteProperty(ownerOfOwner, ownerKey);
  }
}

/**
 * Strips unusable values in place. Issues are collected in `"partial"` mode on purpose: it never
 * reports a missing root axis (so an invalid `palette.brand` removes only that key, not the whole
 * palette), while a missing deep member such as a spring's `damping` still drops its container.
 */
function sanitize(value: Record<string, unknown>): void {
  for (let pass = 0; pass < MAX_SANITIZE_PASSES; pass += 1) {
    const fatal = collectConfigIssues(value, "partial").filter((issue) => !isUsable(issue));
    if (fatal.length === 0) {
      return;
    }
    for (const issue of fatal) {
      removeAtPath(value, issue.path);
    }
  }
}

/**
 * Parses the serialized `config` prop of a provider into a safe value. A valid full or partial
 * config is returned as is. Otherwise every issue is reported once (with its JSON Pointer path):
 * values that are merely outside the supported range are kept, while unusable ones (wrong type,
 * unknown enum literal, invalid color, unknown key) are stripped so the subtree keeps rendering
 * with inherited or preset defaults instead of throwing during token compilation.
 */
export function parseProviderConfig(
  serialized: string,
): VolouxConfig | PartialVolouxConfig | undefined {
  const value: unknown = JSON.parse(serialized);
  if (!isRecord(value)) {
    reportIssues(collectConfigIssues(value, "partial"));
    return undefined;
  }
  const mode = "version" in value ? "full" : "partial";
  const initialIssues = collectConfigIssues(value, mode);
  reportIssues(initialIssues);
  if (isAcceptedConfig(value, initialIssues)) {
    return value;
  }
  sanitize(value);
  if (isAcceptedConfig(value, collectConfigIssues(value, mode))) {
    return value;
  }
  // A full config that lost a required member can no longer replace the subtree configuration,
  // so what is left is applied as a partial override of the inherited one.
  Reflect.deleteProperty(value, "version");
  return isAcceptedConfig(value, collectConfigIssues(value, "partial")) ? value : undefined;
}
