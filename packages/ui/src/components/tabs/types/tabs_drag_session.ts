export interface TabsDragSession {
  readonly pointerId: number;
  readonly startIndex: number;
  readonly startCoord: number;
  readonly dragValue: string;
  activated: boolean;
  overIndex: number;
}
