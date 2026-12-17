export interface VideoPrimitiveState {
  readonly playing: boolean;
  readonly muted: boolean;
  readonly volume: number;
  readonly currentTime: number;
  readonly captionsEnabled: boolean;
}
