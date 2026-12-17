import { formatFileSize } from "./format_file_size.js";

import type { FileUploadCandidate } from "../types/file_upload_candidate.js";
import type { FileUploadValidationResult } from "../types/file_upload_validation_result.js";

export function validateFileCandidates(options: {
  readonly candidates: readonly FileUploadCandidate[];
  readonly existingCount: number;
  readonly accept?: readonly string[] | undefined;
  readonly maxSizeBytes?: number | undefined;
  readonly maxFiles?: number | undefined;
  readonly multiple?: boolean | undefined;
}): FileUploadValidationResult {
  const acceptPatterns = options.accept ?? [];
  const accepted: FileUploadCandidate[] = [];
  const errors: string[] = [];
  const rejections: Array<{ readonly name: string; readonly reason: string }> = [];
  const allowMultiple = options.multiple !== false;
  const maxLimit = allowMultiple
    ? (options.maxFiles ?? Number.POSITIVE_INFINITY)
    : Math.min(1, options.maxFiles ?? 1);

  for (const candidate of options.candidates) {
    if (options.existingCount + accepted.length >= maxLimit) {
      const reason = `Maximum file limit (${String(maxLimit)}) reached.`;
      rejections.push({ name: candidate.name, reason });
      errors.push(`${candidate.name}: ${reason}`);
      continue;
    }
    if (acceptPatterns.length > 0) {
      const lowerName = candidate.name.toLowerCase();
      const lowerType = candidate.type.toLowerCase();
      let matched = false;
      for (const rawPattern of acceptPatterns) {
        const pattern = rawPattern.trim().toLowerCase();
        if (
          pattern.length === 0 ||
          pattern === "*/*" ||
          (pattern.startsWith(".") && lowerName.endsWith(pattern)) ||
          (pattern.endsWith("/*") && lowerType.startsWith(pattern.slice(0, -1))) ||
          lowerType === pattern
        ) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        const reason = "Unsupported file type.";
        rejections.push({ name: candidate.name, reason });
        errors.push(`${candidate.name}: unsupported file type.`);
        continue;
      }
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
