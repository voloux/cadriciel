import type { ElectronAdapter } from "@voloux/ui/core";

import type { FileUploadCandidate } from "./file_upload_candidate.js";
import type { FileUploadItem } from "./file_upload_item.js";

export interface FileUploadSyncOptions {
  readonly files: readonly FileUploadItem[];
  readonly accept?: readonly string[] | undefined;
  readonly maxSizeBytes?: number | undefined;
  readonly maxFiles?: number | undefined;
  readonly multiple?: boolean | undefined;
  readonly dropzoneDisabled: boolean;
  readonly canReorder: boolean;
  readonly electronAdapter?: ElectronAdapter | null | undefined;
  readonly onFilesAdded?: ((files: readonly FileUploadCandidate[]) => void) | undefined;
  readonly onFilesRejected?:
    | ((rejections: ReadonlyArray<{ readonly name: string; readonly reason: string }>) => void)
    | undefined;
  readonly onReorderFiles?: ((files: readonly FileUploadItem[]) => void) | undefined;
  readonly onRemoveFile?: ((fileId: string) => void) | undefined;
  readonly onRetryFile?: ((fileId: string) => void) | undefined;
}
