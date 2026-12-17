export interface TemporalState {
  readonly viewYear: number;
  readonly viewMonth: number;
  readonly selectedIso: string | null;
  readonly focusedIso: string | null;
  readonly open: boolean;
}
