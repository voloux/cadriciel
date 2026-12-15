export interface SnapToGridResult {
  readonly value: number;
  readonly snapped: boolean;
  readonly snapTarget: number | null;
}
