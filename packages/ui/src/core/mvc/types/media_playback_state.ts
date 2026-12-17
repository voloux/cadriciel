export interface MediaPlaybackState {
  readonly playing: boolean;
  readonly muted: boolean;
  readonly volume: number;
  readonly currentTime: number;
  readonly duration: number;
  readonly playbackRate: number;
  readonly seeking: boolean;
}
