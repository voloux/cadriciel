import { BaseModel } from "@voloux/ui/core";

import { formatFileSize } from "../utils/format_file_size.js";

import type { FileUploadItem } from "../types/file_upload_item.js";
import type { FileUploadState } from "../types/file_upload_state.js";
import type { FileUploadStatus } from "../types/file_upload_status.js";

export class FileUploadModel extends BaseModel<FileUploadState> {
  constructor() {
    super({
      dragOver: false,
      dropzoneFocused: false,
      rejectionMessages: [],
      draggedIndex: null,
      dropTargetIndex: null,
    });
  }

  static resolveStatusLabel(status: FileUploadStatus): string {
    if (status === "uploading") {
      return "Uploading";
    }
    if (status === "complete") {
      return "Complete";
    }
    if (status === "error") {
      return "Failed";
    }
    return "Pending";
  }

  static resolveBarColor(
    isError: boolean,
    isComplete: boolean,
    dangerColor: string,
    successColor: string,
    brandColor: string,
  ): string {
    if (isError) {
      return dangerColor;
    }
    if (isComplete) {
      return successColor;
    }
    return brandColor;
  }

  static resolveProgressValue(item: FileUploadItem): number {
    if (item.progress !== undefined) {
      return Math.max(0, Math.min(100, Math.round(item.progress)));
    }
    if (item.status === "complete") {
      return 100;
    }
    return 0;
  }

  static resolveDerivedValidationError(options: {
    readonly errorMessage?: string | undefined;
    readonly rejectionMessages: readonly string[];
    readonly maxFiles?: number | undefined;
    readonly maxSizeBytes?: number | undefined;
    readonly files: readonly FileUploadItem[];
  }): string | undefined {
    if (options.errorMessage !== undefined && options.errorMessage.length > 0) {
      return options.errorMessage;
    }
    if (options.rejectionMessages.length > 0) {
      return options.rejectionMessages.join(" ");
    }
    if (options.maxFiles !== undefined && options.files.length > options.maxFiles) {
      return `Maximum of ${String(options.maxFiles)} files allowed.`;
    }
    if (options.maxSizeBytes !== undefined) {
      for (const file of options.files) {
        if (file.size > options.maxSizeBytes) {
          return `${file.name} exceeds maximum size of ${formatFileSize(options.maxSizeBytes)}.`;
        }
      }
    }
    return undefined;
  }

  static resolveHelperSummary(options: {
    readonly helperText?: string | undefined;
    readonly accept?: readonly string[] | undefined;
    readonly maxSizeBytes?: number | undefined;
    readonly maxFiles?: number | undefined;
  }): string {
    if (options.helperText !== undefined) {
      return options.helperText;
    }
    const parts: string[] = [];
    if (options.accept !== undefined && options.accept.length > 0) {
      parts.push(`Accepted: ${options.accept.join(", ")}`);
    }
    if (options.maxSizeBytes !== undefined) {
      parts.push(`Max size: ${formatFileSize(options.maxSizeBytes)}`);
    }
    if (options.maxFiles !== undefined) {
      parts.push(`Up to ${String(options.maxFiles)} files`);
    }
    return parts.length > 0 ? parts.join(" · ") : "Select files to upload";
  }

  setDragOver(dragOver: boolean): void {
    this.updateState((prev) => (prev.dragOver === dragOver ? prev : { ...prev, dragOver }));
  }

  setDropzoneFocused(dropzoneFocused: boolean): void {
    this.updateState((prev) =>
      prev.dropzoneFocused === dropzoneFocused ? prev : { ...prev, dropzoneFocused },
    );
  }

  setRejectionMessages(rejectionMessages: readonly string[]): void {
    this.updateState((prev) => ({ ...prev, rejectionMessages }));
  }

  setDragVisual(draggedIndex: number | null, dropTargetIndex: number | null): void {
    this.updateState((prev) =>
      prev.draggedIndex === draggedIndex && prev.dropTargetIndex === dropTargetIndex
        ? prev
        : { ...prev, draggedIndex, dropTargetIndex },
    );
  }
}
