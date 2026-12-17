export interface AudioPrimitiveState {
  readonly playing: boolean;
  readonly muted: boolean;
  readonly volume: number;
  readonly currentTime: number;
}
