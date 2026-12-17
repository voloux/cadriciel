export interface BottomSheetDragCallbacks {
  readonly onImpactMedium: () => void;
  readonly onBoundary: () => void;
  readonly onSelection: () => void;
}
