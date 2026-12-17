export interface DataTableRowReorderDragState {
  readonly rowId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}
