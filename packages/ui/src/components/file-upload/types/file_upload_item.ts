import type { FileUploadStatus } from "./file_upload_status.js";

export interface FileUploadItem {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly type?: string | undefined;
  readonly previewUrl?: string | undefined;
  readonly progress?: number | undefined;
  readonly status: FileUploadStatus;
  readonly errorMessage?: string | undefined;
}
