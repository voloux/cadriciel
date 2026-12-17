export interface SwitchDragSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly initialChecked: boolean;
  dragged: boolean;
  latestProgress: number;
}
