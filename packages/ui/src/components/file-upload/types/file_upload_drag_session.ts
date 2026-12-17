export interface FileUploadDragSession {
  readonly fromIndex: number;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  activated: boolean;
  lastDropSlot: number;
}
