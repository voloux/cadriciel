export interface MapWheelEvent {
  readonly deltaY: number;
  readonly deltaMode?: number | undefined;
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly preventDefault: () => void;
}
