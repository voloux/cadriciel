export interface FileUploadState {
  readonly dragOver: boolean;
  readonly dropzoneFocused: boolean;
  readonly rejectionMessages: readonly string[];
  readonly draggedIndex: number | null;
  readonly dropTargetIndex: number | null;
}
