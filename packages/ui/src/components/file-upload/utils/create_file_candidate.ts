import { isBrowserFile } from "./is_browser_file.js";

import type { PickedFileInfo } from "@voloux/ui/primitives";

import type { FileUploadCandidate } from "../types/file_upload_candidate.js";

/** What an app gets for a picked, dropped, or pasted file. */
export function createFileCandidate(picked: PickedFileInfo): FileUploadCandidate {
  const { name, size, type, path, raw } = picked;
  return {
    name,
    size,
    type,
    file: isBrowserFile(raw) ? raw : undefined,
    // Electron tells an empty path for files that do not lie on the disk, such as a screenshot.
    path: path === "" ? undefined : path,
  };
}
