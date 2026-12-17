import type { ReactNode } from "react";

export function resolveKeyValueCopyText(value: ReactNode, copyValue: string | undefined): string {
  if (copyValue !== undefined) {
    return copyValue;
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return "";
}
