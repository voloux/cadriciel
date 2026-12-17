import type { FileUploadItem } from "./file_upload_item.js";
import type { FileUploadPointerEvent } from "./file_upload_pointer_event.js";

export interface FileUploadRowProps {
  readonly item: FileUploadItem;
  readonly index: number;
  readonly isDisabled: boolean;
  readonly canReorder: boolean;
  readonly isBeingDragged: boolean;
  readonly showDropLine: boolean;
  readonly showDropLineAfter: boolean;
  readonly showDropGhost: boolean;
  readonly testId: string | undefined;
  readonly reducedMotion: boolean;
  readonly onRetryFile: ((id: string) => void) | undefined;
  readonly onRemoveFile: ((id: string) => void) | undefined;
  readonly onRowRef: (node: unknown) => void;
  readonly onDragStartAttempt: (event: FileUploadPointerEvent) => void;
  readonly onDragMove: (event: FileUploadPointerEvent) => void;
  readonly onDragEnd: (event: FileUploadPointerEvent) => void;
  readonly onDragCancel: (event: FileUploadPointerEvent) => void;
  readonly onKeyboardReorder: (direction: -1 | 1) => void;
}
