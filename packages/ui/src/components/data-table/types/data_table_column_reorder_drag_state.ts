export interface DataTableColumnReorderDragState {
  readonly columnId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}
