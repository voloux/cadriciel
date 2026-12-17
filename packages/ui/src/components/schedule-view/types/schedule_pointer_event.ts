export interface SchedulePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly stopPropagation?: (() => void) | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
      }
    | undefined;
}
