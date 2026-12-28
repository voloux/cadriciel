export interface BottomSheetPointerEvent {
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly nativeEvent?: object | undefined;
  readonly stopPropagation: () => void;
}
