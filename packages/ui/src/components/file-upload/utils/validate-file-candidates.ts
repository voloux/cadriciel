import { formatFileSize } from "./format-file-size.js";

import type { FileUploadCandidate } from "../types/file-upload-candidate.js";
import type { FileUploadValidationResult } from "../types/file-upload-validation-result.js";

function matchesAcceptPattern(candidate: FileUploadCandidate, accept: readonly string[]): boolean {
  if (accept.length === 0) {
    return true;
  }
  const lowerName = candidate.name.toLowerCase();
  const lowerType = candidate.type.toLowerCase();

  for (const rawPattern of accept) {
    const pattern = rawPattern.trim().toLowerCase();
    if (pattern.length === 0 || pattern === "*/*") {
      return true;
    }
    if (pattern.startsWith(".") && lowerName.endsWith(pattern)) {
      return true;
    }
    if (pattern.endsWith("/*")) {
      const prefix = pattern.slice(0, -1);
      if (lowerType.startsWith(prefix)) {
        return true;
      }
    }
    if (lowerType === pattern) {
      return true;
    }
  }
  return false;
}

export function validateFileCandidates(options: {
  readonly candidates: readonly FileUploadCandidate[];
  readonly existingCount: number;
  readonly accept?: readonly string[] | undefined;
  readonly maxSizeBytes?: number | undefined;
  readonly maxFiles?: number | undefined;
  readonly multiple?: boolean | undefined;
}): FileUploadValidationResult {
  const accepted: FileUploadCandidate[] = [];
  const errors: string[] = [];
  const rejections: Array<{ readonly name: string; readonly reason: string }> = [];
  const allowMultiple = options.multiple !== false;
  const maxLimit = allowMultiple
    ? (options.maxFiles ?? Number.POSITIVE_INFINITY)
    : Math.min(1, options.maxFiles ?? 1);

  for (const candidate of options.candidates) {
    if (options.existingCount + accepted.length >= maxLimit) {
      const reason = `Maximum file limit (${maxLimit}) reached.`;
      rejections.push({ name: candidate.name, reason });
      errors.push(`${candidate.name}: ${reason}`);
      continue;
    }
    if (options.accept !== undefined && !matchesAcceptPattern(candidate, options.accept)) {
      const reason = "Unsupported file type.";
      rejections.push({ name: candidate.name, reason });
      errors.push(`${candidate.name}: unsupported file type.`);
      continue;
    }
    if (options.maxSizeBytes !== undefined && candidate.size > options.maxSizeBytes) {
      const reason = `Exceeds maximum size of ${formatFileSize(options.maxSizeBytes)}.`;
      rejections.push({ name: candidate.name, reason });
      errors.push(
        `${candidate.name}: exceeds maximum size of ${formatFileSize(options.maxSizeBytes)}.`,
      );
      continue;
    }
    accepted.push(candidate);
  }

  return { accepted, errors, rejections };
}
