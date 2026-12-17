import type { FileUploadCandidate } from "./file_upload_candidate.js";

export interface FileUploadValidationResult {
  readonly accepted: readonly FileUploadCandidate[];
  readonly errors: readonly string[];
  readonly rejections: ReadonlyArray<{ readonly name: string; readonly reason: string }>;
}
