export interface CarouselDragState {
  readonly x: number;
  readonly y: number;
  readonly pointerId: number | undefined;
  axisLock: "none" | "horizontal" | "vertical";
  captured: boolean;
  hitBoundary: boolean;
  lastX: number;
  lastTime: number;
  velocityPxPerSec: number;
}
