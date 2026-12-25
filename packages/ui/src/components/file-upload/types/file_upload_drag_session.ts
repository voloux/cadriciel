export interface FileUploadDragSession {
  readonly fromIndex: number;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  isTouchPending: boolean;
  activated: boolean;
  lastDropSlot: number;
}
