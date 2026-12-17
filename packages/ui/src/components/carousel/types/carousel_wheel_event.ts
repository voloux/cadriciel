export interface CarouselWheelEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly preventDefault?: (() => void) | undefined;
}
