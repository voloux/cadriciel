import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FileUploadCandidate } from "./file-upload-candidate.js";
import type { FileUploadItem } from "./file-upload-item.js";

export interface FileUploadProps {
  readonly files: readonly FileUploadItem[];
  readonly accept?: readonly string[] | undefined;
  readonly maxSizeBytes?: number | undefined;
  readonly maxFiles?: number | undefined;
  readonly multiple?: boolean | undefined;
  readonly reorderable?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly dropzoneLabel?: string | undefined;
  readonly helperText?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly onFilesAdded?: ((files: readonly FileUploadCandidate[]) => void) | undefined;
  readonly onFilesRejected?:
    | ((rejections: ReadonlyArray<{ readonly name: string; readonly reason: string }>) => void)
    | undefined;
  readonly onReorderFiles?: ((files: readonly FileUploadItem[]) => void) | undefined;
  readonly onRemoveFile?: ((fileId: string) => void) | undefined;
  readonly onRetryFile?: ((fileId: string) => void) | undefined;
  readonly onBrowsePress?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
