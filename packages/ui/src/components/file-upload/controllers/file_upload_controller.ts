import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { FileUploadModel } from "../models/file_upload_model.js";
import { extractPastedFileCandidates } from "../utils/extract_pasted_file_candidates.js";
import { reorderFileItems } from "../utils/reorder_file_items.js";
import { validateFileCandidates } from "../utils/validate_file_candidates.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { FileUploadCandidate } from "../types/file_upload_candidate.js";
import type { FileUploadDragSession } from "../types/file_upload_drag_session.js";
import type { FileUploadItem } from "../types/file_upload_item.js";
import type { FileUploadPointerEvent } from "../types/file_upload_pointer_event.js";
import type { FileUploadState } from "../types/file_upload_state.js";
import type { FileUploadStatus } from "../types/file_upload_status.js";
import type { FileUploadSyncOptions } from "../types/file_upload_sync_options.js";

export class FileUploadController extends BaseController<FileUploadState, FileUploadModel> {
  #options: FileUploadSyncOptions = { files: [], dropzoneDisabled: false, canReorder: false };
  #dragSession: FileUploadDragSession | null = null;
  #pendingFocusId: string | null = null;

  constructor(model?: FileUploadModel) {
    super(model ?? new FileUploadModel());
  }

  static #isMeasurableRowNode(
    value: unknown,
  ): value is {
    readonly getBoundingClientRect: () => { readonly top: number; readonly height: number };
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "getBoundingClientRect" in value &&
      typeof value.getBoundingClientRect === "function"
    );
  }

  static #isEventTargetLike(
    value: unknown,
  ): value is {
    readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
    readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "addEventListener" in value &&
      typeof value.addEventListener === "function" &&
      "removeEventListener" in value &&
      typeof value.removeEventListener === "function"
    );
  }

  static resolveStatusLabel(status: FileUploadStatus): string {
    return FileUploadModel.resolveStatusLabel(status);
  }

  static resolveBarColor(
    isError: boolean,
    isComplete: boolean,
    dangerColor: string,
    successColor: string,
    brandColor: string,
  ): string {
    return FileUploadModel.resolveBarColor(
      isError,
      isComplete,
      dangerColor,
      successColor,
      brandColor,
    );
  }

  static resolveProgressValue(item: FileUploadItem): number {
    return FileUploadModel.resolveProgressValue(item);
  }

  static resolveDerivedValidationError(options: {
    readonly errorMessage?: string | undefined;
    readonly rejectionMessages: readonly string[];
    readonly maxFiles?: number | undefined;
    readonly maxSizeBytes?: number | undefined;
    readonly files: readonly FileUploadItem[];
  }): string | undefined {
    return FileUploadModel.resolveDerivedValidationError(options);
  }

  static resolveHelperSummary(options: {
    readonly helperText?: string | undefined;
    readonly accept?: readonly string[] | undefined;
    readonly maxSizeBytes?: number | undefined;
    readonly maxFiles?: number | undefined;
  }): string {
    return FileUploadModel.resolveHelperSummary(options);
  }

  syncOptions(options: FileUploadSyncOptions): void {
    this.#options = options;
  }

  setDragOver(dragOver: boolean): void {
    this.model.setDragOver(dragOver);
  }

  setDropzoneFocused(focused: boolean): void {
    this.model.setDropzoneFocused(focused);
  }

  attachPasteListener(
    node: unknown,
    onTactile?: (event: HapticEvent) => void,
  ): (() => void) | undefined {
    if (!FileUploadController.#isEventTargetLike(node)) {
      return undefined;
    }
    const onPaste = (event: unknown): void => {
      if (this.#options.dropzoneDisabled) {
        return;
      }
      const candidates = extractPastedFileCandidates(event);
      if (candidates.length > 0) {
        this.handleFilesSelected(candidates, onTactile);
      }
    };
    node.addEventListener("paste", onPaste);
    return (): void => {
      node.removeEventListener("paste", onPaste);
    };
  }

  restorePendingRowFocus(rowNodes: ReadonlyMap<number, unknown>): void {
    const pendingId = this.#pendingFocusId;
    if (pendingId === null) {
      return;
    }
    this.#pendingFocusId = null;
    const nextIndex = this.#options.files.findIndex((file) => file.id === pendingId);
    if (nextIndex !== -1) {
      DomInteractionController.focusDomElement(rowNodes.get(nextIndex));
    }
  }

  handleRemove(fileId: string, onTactile?: (event: HapticEvent) => void): void {
    onTactile?.("impactLight");
    this.#options.onRemoveFile?.(fileId);
  }

  handleRetry(fileId: string, onTactile?: (event: HapticEvent) => void): void {
    onTactile?.("selection");
    this.#options.onRetryFile?.(fileId);
  }

  handleReorder(
    fromIndex: number,
    toIndex: number,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (!this.#options.canReorder || this.#options.onReorderFiles === undefined) {
      return;
    }
    if (toIndex < 0 || toIndex >= this.#options.files.length) {
      onTactile?.("boundary");
      return;
    }
    if (fromIndex === toIndex) {
      return;
    }
    const nextFiles = reorderFileItems(this.#options.files, fromIndex, toIndex);
    onTactile?.("snap");
    this.#options.onReorderFiles(nextFiles);
  }

  handleKeyboardReorder(
    idx: number,
    itemId: string,
    direction: -1 | 1,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const targetIndex = idx + direction;
    if (targetIndex >= 0 && targetIndex < this.#options.files.length) {
      this.#pendingFocusId = itemId;
    }
    this.handleReorder(idx, targetIndex, onTactile);
  }

  handleFilesSelected(
    pickedFiles: readonly FileUploadCandidate[],
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (this.#options.dropzoneDisabled || pickedFiles.length === 0) {
      return;
    }
    const candidates: readonly FileUploadCandidate[] = pickedFiles.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
      previewUrl: file.previewUrl,
    }));
    const validation = validateFileCandidates({
      candidates,
      existingCount: this.#options.files.length,
      accept: this.#options.accept,
      maxSizeBytes: this.#options.maxSizeBytes,
      maxFiles: this.#options.maxFiles,
      multiple: this.#options.multiple,
    });

    if (validation.rejections.length > 0) {
      this.model.setRejectionMessages(validation.errors);
      onTactile?.("warningError");
      this.#options.onFilesRejected?.(validation.rejections);
    } else {
      this.model.setRejectionMessages([]);
    }

    if (validation.accepted.length > 0 && this.#options.onFilesAdded !== undefined) {
      onTactile?.("selection");
      this.#options.onFilesAdded(validation.accepted);
    }
  }

  handleDragStartAttempt(idx: number, event: FileUploadPointerEvent): void {
    if (!this.#options.canReorder || event.clientX === undefined || event.clientY === undefined) {
      return;
    }
    this.#dragSession = {
      fromIndex: idx,
      pointerId: event.pointerId ?? 1,
      startX: event.clientX,
      startY: event.clientY,
      activated: false,
      lastDropSlot: idx,
    };
  }

  handleDragMove(
    event: FileUploadPointerEvent,
    context: {
      readonly activationDistancePx: number;
      readonly rowNodes: ReadonlyMap<number, unknown>;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const session = this.#dragSession;
    if (
      session === null ||
      session.pointerId !== (event.pointerId ?? 1) ||
      event.clientX === undefined ||
      event.clientY === undefined
    ) {
      return;
    }
    if (!session.activated) {
      const dist = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
      if (dist < context.activationDistancePx) {
        return;
      }
      session.activated = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
      this.model.setDragVisual(session.fromIndex, this.model.getState().dropTargetIndex);
      context.onTactile?.("dragStart");
    }
    const nextDrop = this.#resolveDropSlotFromY(event.clientY, context.rowNodes);
    if (nextDrop !== session.lastDropSlot) {
      session.lastDropSlot = nextDrop;
      this.model.setDragVisual(session.fromIndex, nextDrop);
      context.onTactile?.("selection");
    }
  }

  handleDragEnd(event: FileUploadPointerEvent, onTactile?: (event: HapticEvent) => void): void {
    const session = this.#dragSession;
    if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
      return;
    }
    this.#dragSession = null;
    if (session.activated) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
      const toIndex =
        session.lastDropSlot > session.fromIndex ? session.lastDropSlot - 1 : session.lastDropSlot;
      if (toIndex !== session.fromIndex) {
        this.handleReorder(session.fromIndex, toIndex, onTactile);
      }
    }
    this.model.setDragVisual(null, null);
  }

  handleDragCancel(event: FileUploadPointerEvent): void {
    const session = this.#dragSession;
    if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
      return;
    }
    this.#dragSession = null;
    if (session.activated) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
    }
    this.model.setDragVisual(null, null);
  }

  #resolveDropSlotFromY(clientY: number, rowNodes: ReadonlyMap<number, unknown>): number {
    for (let i = 0; i < this.#options.files.length; i += 1) {
      const node = rowNodes.get(i);
      if (FileUploadController.#isMeasurableRowNode(node)) {
        const rect = node.getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          return i;
        }
      }
    }
    return this.#options.files.length;
  }

  protected override onUnmount(): void {
    this.#dragSession = null;
    this.#pendingFocusId = null;
  }
}
