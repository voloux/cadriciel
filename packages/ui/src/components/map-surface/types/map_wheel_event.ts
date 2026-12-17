export interface MapWheelEvent {
  readonly deltaY: number;
  readonly deltaMode?: number | undefined;
  readonly preventDefault: () => void;
}
