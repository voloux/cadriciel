export interface BottomSheetState {
  readonly open: boolean;
  readonly detentIndex: number;
  readonly dragOffsetY: number;
  readonly isDragging: boolean;
}
