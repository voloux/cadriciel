import { BaseModel } from "./base_model.js";

import type { MediaPlaybackState } from "../types/media_playback_state.js";

export class MediaPlaybackModel extends BaseModel<MediaPlaybackState> {
  constructor(initialDuration = 0) {
    super({
      playing: false,
      muted: false,
      volume: 1,
      currentTime: 0,
      duration: Math.max(0, initialDuration),
      playbackRate: 1,
      seeking: false,
    });
  }

  setPlaying(playing: boolean): void {
    this.updateState((prev) => (prev.playing === playing ? prev : { ...prev, playing }));
  }

  setMuted(muted: boolean): void {
    this.updateState((prev) => (prev.muted === muted ? prev : { ...prev, muted }));
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.updateState((prev) =>
      prev.volume === clamped ? prev : { ...prev, volume: clamped, muted: clamped === 0 },
    );
  }

  setCurrentTime(seconds: number): void {
    this.updateState((prev) => {
      const upper = prev.duration > 0 ? prev.duration : Math.max(0, seconds);
      const clamped = Math.max(0, Math.min(upper, seconds));
      return prev.currentTime === clamped ? prev : { ...prev, currentTime: clamped };
    });
  }

  setDuration(duration: number): void {
    const next = Math.max(0, duration);
    this.updateState((prev) => (prev.duration === next ? prev : { ...prev, duration: next }));
  }

  setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.25, Math.min(4, rate));
    this.updateState((prev) =>
      prev.playbackRate === clamped ? prev : { ...prev, playbackRate: clamped },
    );
  }

  setSeeking(seeking: boolean): void {
    this.updateState((prev) => (prev.seeking === seeking ? prev : { ...prev, seeking }));
  }
}
