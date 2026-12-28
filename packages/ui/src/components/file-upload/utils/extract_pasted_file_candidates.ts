import { createFileCandidate } from "./create_file_candidate.js";

import type { FileUploadCandidate } from "../types/file_upload_candidate.js";

export function extractPastedFileCandidates(event: unknown): readonly FileUploadCandidate[] {
  if (typeof event !== "object" || event === null || !("clipboardData" in event)) {
    return [];
  }
  const clipboard = event.clipboardData;
  if (typeof clipboard !== "object" || clipboard === null || !("files" in clipboard)) {
    return [];
  }
  const fileList = clipboard.files;
  if (typeof fileList !== "object" || fileList === null || !("length" in fileList)) {
    return [];
  }
  const length = typeof fileList.length === "number" ? fileList.length : 0;
  const candidates: FileUploadCandidate[] = [];
  for (let i = 0; i < length; i += 1) {
    const entry: unknown = Reflect.get(fileList, i);
    if (
      typeof entry === "object" &&
      entry !== null &&
      "name" in entry &&
      typeof entry.name === "string" &&
      "size" in entry &&
      typeof entry.size === "number"
    ) {
      const type = "type" in entry && typeof entry.type === "string" ? entry.type : "";
      candidates.push(
        createFileCandidate({ name: entry.name, size: entry.size, type, raw: entry }),
      );
    }
  }
  return candidates;
}
