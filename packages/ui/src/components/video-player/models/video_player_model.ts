import { MediaPlaybackModel } from "@voloux/ui/core";

import { videoPlayerDefaults } from "../constants/video_player_defaults.js";

import type { VideoPlayerOptions } from "../types/video_player_options.js";
import type { VideoPlayerState } from "../types/video_player_state.js";

export class VideoPlayerModel extends MediaPlaybackModel {
  #videoState: VideoPlayerState;
  #explicitDurationSec: number | undefined;
  #lastVolume = 1;

  constructor(options?: VideoPlayerOptions) {
    const resolved: VideoPlayerOptions = options ?? {
      initialTimeSec: 0,
      captionsEnabled: false,
      playbackRate: 1,
      muted: false,
      reducedMotion: false,
      isRtl: false,
    };
    const startTime = VideoPlayerModel.#resolveStart(resolved.initialTimeSec);
    const safeDuration = VideoPlayerModel.#resolveDuration(resolved.durationSec, null, startTime);
    const initialTime = Math.min(safeDuration, startTime);
    const initialVolume = resolved.muted ? 0 : 1;

    super(safeDuration);

    this.#explicitDurationSec = resolved.durationSec;
    this.#videoState = VideoPlayerModel.#composeState({
      playing: false,
      muted: resolved.muted,
      volume: initialVolume,
      currentTime: initialTime,
      duration: safeDuration,
      playbackRate: resolved.playbackRate,
      seeking: false,
      mediaDurationSec: null,
      captionsOn: resolved.captionsEnabled,
      captionCue: "",
      syncedSrcProp: resolved.src,
      syncedTimeProp: resolved.initialTimeSec,
      syncedMutedProp: resolved.muted,
      syncedCaptionsProp: resolved.captionsEnabled,
      syncedRateProp: resolved.playbackRate,
      scrubFocused: false,
      volumeFocused: false,
      isSpeedBoost: false,
      seekFlash: null,
      isFullscreen: false,
      width: 0,
      showRemaining: false,
      hudHovered: false,
      seekHovered: false,
      playPressed: false,
      reducedMotion: resolved.reducedMotion,
      isRtl: resolved.isRtl,
    });
    this.syncStateSilent(() => this.#videoState);
  }

  static #resolveStart(initialTimeSec: number): number {
    return Number.isFinite(initialTimeSec) ? Math.max(0, initialTimeSec) : 0;
  }

  static #resolveDuration(
    explicitDurationSec: number | undefined,
    mediaDurationSec: number | null,
    currentTime: number,
  ): number {
    const requested =
      explicitDurationSec ??
      // The length of a file is known late, but it is no shorter than the time at which it starts.
      Math.max(mediaDurationSec ?? videoPlayerDefaults.fallbackDurationSec, currentTime);
    return Number.isFinite(requested) ? Math.max(1, requested) : 1;
  }

  static #composeState(
    base: Omit<VideoPlayerState, "effectiveVolume" | "isMuted" | "progressPercent">,
  ): VideoPlayerState {
    const effectiveVolume = base.muted ? 0 : base.volume;
    const isMuted = base.muted || base.volume === 0;
    const progressPercent = Math.min(100, Math.max(0, (base.currentTime / base.duration) * 100));
    return { ...base, effectiveVolume, isMuted, progressPercent };
  }

  override getState(): Readonly<VideoPlayerState> {
    return this.#videoState;
  }

  getLastVolume(): number {
    return this.#lastVolume;
  }

  syncOptions(options: VideoPlayerOptions): void {
    const prev = this.#videoState;
    this.#explicitDurationSec = options.durationSec;
    const isOtherFile = prev.syncedSrcProp !== options.src;
    let nextTime = prev.currentTime;
    if (isOtherFile) {
      // Another file starts at its beginning, or at the time that comes with it.
      nextTime = Object.is(prev.syncedTimeProp, options.initialTimeSec)
        ? 0
        : VideoPlayerModel.#resolveStart(options.initialTimeSec);
    }
    const nextDuration = VideoPlayerModel.#resolveDuration(
      options.durationSec,
      prev.mediaDurationSec,
      nextTime,
    );
    if (isOtherFile) {
      nextTime = Math.min(nextDuration, nextTime);
    }

    let nextMuted = prev.muted;
    let nextVolume = prev.volume;
    if (prev.syncedMutedProp !== options.muted) {
      nextMuted = options.muted;
      if (!options.muted && nextVolume === 0) {
        nextVolume = 1;
      }
    }

    const nextCaptionsOn =
      prev.syncedCaptionsProp !== options.captionsEnabled
        ? options.captionsEnabled
        : prev.captionsOn;
    const nextRate = !Object.is(prev.syncedRateProp, options.playbackRate)
      ? options.playbackRate
      : prev.playbackRate;

    if (
      prev.duration === nextDuration &&
      prev.currentTime === nextTime &&
      prev.muted === nextMuted &&
      prev.volume === nextVolume &&
      prev.captionsOn === nextCaptionsOn &&
      Object.is(prev.playbackRate, nextRate) &&
      prev.syncedSrcProp === options.src &&
      Object.is(prev.syncedTimeProp, options.initialTimeSec) &&
      prev.syncedMutedProp === options.muted &&
      prev.syncedCaptionsProp === options.captionsEnabled &&
      Object.is(prev.syncedRateProp, options.playbackRate) &&
      prev.reducedMotion === options.reducedMotion &&
      prev.isRtl === options.isRtl
    ) {
      return;
    }

    const next = VideoPlayerModel.#composeState({
      ...prev,
      duration: nextDuration,
      currentTime: nextTime,
      muted: nextMuted,
      volume: nextVolume,
      captionsOn: nextCaptionsOn,
      playbackRate: nextRate,
      syncedSrcProp: options.src,
      syncedTimeProp: options.initialTimeSec,
      syncedMutedProp: options.muted,
      syncedCaptionsProp: options.captionsEnabled,
      syncedRateProp: options.playbackRate,
      reducedMotion: options.reducedMotion,
      isRtl: options.isRtl,
    });
    this.#videoState = next;
    this.syncStateSilent(() => next);
  }

  override setPlaying(playing: boolean): void {
    if (this.#videoState.playing === playing) {
      return;
    }
    this.#commitPatch({ playing });
  }

  override setMuted(muted: boolean): void {
    if (this.#videoState.muted === muted) {
      return;
    }
    this.#commitPatch({ muted });
  }

  override setVolume(volume: number): void {
    const clamped = Math.round(Math.max(0, Math.min(1, volume)) * 100) / 100;
    if (clamped > 0) {
      this.#lastVolume = clamped;
    }
    const nextMuted = clamped === 0;
    if (this.#videoState.volume === clamped && this.#videoState.muted === nextMuted) {
      return;
    }
    this.#commitPatch({ volume: clamped, muted: nextMuted });
  }

  override setCurrentTime(seconds: number): void {
    const clamped = Number.isFinite(seconds)
      ? Math.min(this.#videoState.duration, Math.max(0, Math.round(seconds)))
      : 0;
    if (this.#videoState.currentTime === clamped) {
      return;
    }
    this.#commitPatch({ currentTime: clamped });
  }

  override setDuration(duration: number): void {
    if (!Number.isFinite(duration) || duration <= 0) {
      return;
    }
    const resolved = VideoPlayerModel.#resolveDuration(this.#explicitDurationSec, duration, 0);
    if (this.#videoState.mediaDurationSec === duration && this.#videoState.duration === resolved) {
      return;
    }
    this.#commitPatch({ mediaDurationSec: duration, duration: resolved });
  }

  override setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.25, Math.min(4, rate));
    if (this.#videoState.playbackRate === clamped) {
      return;
    }
    this.#commitPatch({ playbackRate: clamped });
  }

  override setSeeking(seeking: boolean): void {
    if (this.#videoState.seeking === seeking) {
      return;
    }
    this.#commitPatch({ seeking });
  }

  setMuteAndRestoreVolume(nextMuted: boolean): void {
    let nextVolume = this.#videoState.volume;
    if (!nextMuted && nextVolume === 0) {
      nextVolume = this.#lastVolume > 0 ? this.#lastVolume : 1;
    }
    this.#commitPatch({ muted: nextMuted, volume: nextVolume });
  }

  setCaptionsOn(captionsOn: boolean): void {
    if (this.#videoState.captionsOn === captionsOn) {
      return;
    }
    this.#commitPatch({ captionsOn });
  }

  setCaptionCue(captionCue: string): void {
    if (this.#videoState.captionCue === captionCue) {
      return;
    }
    this.#commitPatch({ captionCue });
  }

  setWidth(width: number): void {
    if (this.#videoState.width === width) {
      return;
    }
    this.#commitPatch({ width });
  }

  setScrubFocused(scrubFocused: boolean): void {
    if (this.#videoState.scrubFocused === scrubFocused) {
      return;
    }
    this.#commitPatch({ scrubFocused });
  }

  setVolumeFocused(volumeFocused: boolean): void {
    if (this.#videoState.volumeFocused === volumeFocused) {
      return;
    }
    this.#commitPatch({ volumeFocused });
  }

  setIsSpeedBoost(isSpeedBoost: boolean): void {
    if (this.#videoState.isSpeedBoost === isSpeedBoost) {
      return;
    }
    this.#commitPatch({ isSpeedBoost });
  }

  setSeekFlash(seekFlash: "back" | "forward" | null): void {
    if (this.#videoState.seekFlash === seekFlash) {
      return;
    }
    this.#commitPatch({ seekFlash });
  }

  setIsFullscreen(isFullscreen: boolean): void {
    if (this.#videoState.isFullscreen === isFullscreen) {
      return;
    }
    this.#commitPatch({ isFullscreen });
  }

  toggleShowRemaining(): void {
    this.#commitPatch({ showRemaining: !this.#videoState.showRemaining });
  }

  setHudHovered(hudHovered: boolean): void {
    if (this.#videoState.hudHovered === hudHovered) {
      return;
    }
    this.#commitPatch({ hudHovered });
  }

  setSeekHovered(seekHovered: boolean): void {
    if (this.#videoState.seekHovered === seekHovered) {
      return;
    }
    this.#commitPatch({ seekHovered });
  }

  setPlayPressed(playPressed: boolean): void {
    if (this.#videoState.playPressed === playPressed) {
      return;
    }
    this.#commitPatch({ playPressed });
  }

  #commitPatch(patch: Partial<VideoPlayerState>): void {
    const next = VideoPlayerModel.#composeState({ ...this.#videoState, ...patch });
    this.#videoState = next;
    this.setState(next);
  }
}
