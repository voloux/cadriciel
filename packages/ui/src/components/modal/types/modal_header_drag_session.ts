export interface ModalHeaderDragSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
  activated: boolean;
}
