import type { Result } from "../../result-pipeline/index.js";

export function isResultLike(value: unknown): value is Result<unknown, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    typeof value.ok === "boolean" &&
    (value.ok ? "value" in value : "error" in value)
  );
}
