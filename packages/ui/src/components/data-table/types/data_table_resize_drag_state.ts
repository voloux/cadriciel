export interface DataTableResizeDragState {
  readonly columnId: string;
  readonly startX: number;
  readonly startWidth: number;
  readonly pointerId: number | undefined;
  lastSnapTarget: number | null;
}
