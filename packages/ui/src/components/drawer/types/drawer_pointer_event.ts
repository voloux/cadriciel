export interface DrawerPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly stopPropagation: () => void;
}
