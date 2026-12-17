import { BaseController } from "./base_controller.js";

import type { MediaPlaybackModel } from "../models/media_playback_model.js";
import type { MediaPlaybackState } from "../types/media_playback_state.js";

export class MediaPlaybackController<
  TModel extends MediaPlaybackModel = MediaPlaybackModel,
> extends BaseController<MediaPlaybackState, TModel> {
  play(): void {
    this.model.setPlaying(true);
  }

  pause(): void {
    this.model.setPlaying(false);
  }

  togglePlay(): void {
    this.model.setPlaying(!this.model.getState().playing);
  }

  toggleMute(): void {
    this.model.setMuted(!this.model.getState().muted);
  }

  setVolume(volume: number): void {
    this.model.setVolume(volume);
  }

  seek(seconds: number): void {
    this.model.setCurrentTime(seconds);
  }

  seekBy(deltaSeconds: number): void {
    this.model.setCurrentTime(this.model.getState().currentTime + deltaSeconds);
  }

  setDuration(duration: number): void {
    this.model.setDuration(duration);
  }

  setPlaybackRate(rate: number): void {
    this.model.setPlaybackRate(rate);
  }

  setSeeking(seeking: boolean): void {
    this.model.setSeeking(seeking);
  }
}
