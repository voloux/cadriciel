import { MediaPlaybackModel } from "@voloux/ui/core";

import type { AudioHoverPreview } from "../types/audio_hover_preview.js";
import type { AudioPlayerOptions } from "../types/audio_player_options.js";
import type { AudioPlayerState } from "../types/audio_player_state.js";

export class AudioPlayerModel extends MediaPlaybackModel {
  #audioState: AudioPlayerState;
  #lastVolume = 1;

  constructor(options?: AudioPlayerOptions) {
    const resolved: AudioPlayerOptions = options ?? {
      durationSec: 1,
      variant: "expanded",
      playbackRate: 1,
      reducedMotion: false,
      isRtl: false,
    };
    const safeDuration = Number.isFinite(resolved.durationSec)
      ? Math.max(1, resolved.durationSec)
      : 1;
    const initialTime = AudioPlayerModel.#clampTime(resolved.currentTimeSec ?? 0, safeDuration);

    super(safeDuration);

    this.#audioState = AudioPlayerModel.#composeState({
      playing: false,
      muted: false,
      volume: 1,
      currentTime: initialTime,
      duration: safeDuration,
      playbackRate: resolved.playbackRate,
      seeking: false,
      variant: resolved.variant,
      syncedSrcProp: resolved.src,
      syncedTimeProp: resolved.currentTimeSec,
      syncedRateProp: resolved.playbackRate,
      playHovered: false,
      playPressed: false,
      muteHovered: false,
      mutePressed: false,
      rateHovered: false,
      ratePressed: false,
      volumeFocused: false,
      waveformFocused: false,
      showRemaining: false,
      measuredWaveWidth: null,
      hoverPreview: null,
      reducedMotion: resolved.reducedMotion,
      isRtl: resolved.isRtl,
    });
    this.syncStateSilent(() => this.#audioState);
  }

  static #clampTime(value: number, duration: number): number {
    return Number.isFinite(value) ? Math.min(duration, Math.max(0, value)) : 0;
  }

  static #composeState(
    base: Omit<
      AudioPlayerState,
      "effectiveVolume" | "isMuted" | "progressRatio" | "waveWidth" | "waveHeight"
    >,
  ): AudioPlayerState {
    const activeTime = Math.min(base.duration, base.currentTime);
    const effectiveVolume = base.muted ? 0 : base.volume;
    const isMuted = base.muted || base.volume === 0;
    const progressRatio = activeTime / base.duration;
    const defaultWaveWidth = base.variant === "compact" ? 160 : 240;
    const waveWidth = base.measuredWaveWidth ?? defaultWaveWidth;
    const waveHeight = base.variant === "compact" ? 28 : 40;

    return {
      ...base,
      currentTime: activeTime,
      effectiveVolume,
      isMuted,
      progressRatio,
      waveWidth,
      waveHeight,
    };
  }

  override getState(): Readonly<AudioPlayerState> {
    return this.#audioState;
  }

  syncOptions(options: AudioPlayerOptions): void {
    const prev = this.#audioState;
    const safeDuration = Number.isFinite(options.durationSec)
      ? Math.max(1, options.durationSec)
      : 1;

    // Another file starts at its beginning, or at the time that comes with it.
    let nextTime =
      prev.syncedSrcProp === options.src ? Math.min(safeDuration, prev.currentTime) : 0;
    if (
      !Object.is(prev.syncedTimeProp, options.currentTimeSec) &&
      options.currentTimeSec !== undefined
    ) {
      nextTime = AudioPlayerModel.#clampTime(options.currentTimeSec, safeDuration);
    }

    const nextRate = !Object.is(prev.syncedRateProp, options.playbackRate)
      ? options.playbackRate
      : prev.playbackRate;

    if (
      prev.duration === safeDuration &&
      prev.currentTime === nextTime &&
      Object.is(prev.playbackRate, nextRate) &&
      prev.syncedSrcProp === options.src &&
      Object.is(prev.syncedTimeProp, options.currentTimeSec) &&
      Object.is(prev.syncedRateProp, options.playbackRate) &&
      prev.variant === options.variant &&
      prev.reducedMotion === options.reducedMotion &&
      prev.isRtl === options.isRtl
    ) {
      return;
    }

    const next = AudioPlayerModel.#composeState({
      ...prev,
      duration: safeDuration,
      currentTime: nextTime,
      playbackRate: nextRate,
      syncedSrcProp: options.src,
      syncedTimeProp: options.currentTimeSec,
      syncedRateProp: options.playbackRate,
      variant: options.variant,
      reducedMotion: options.reducedMotion,
      isRtl: options.isRtl,
    });
    this.#audioState = next;
    this.syncStateSilent(() => next);
  }

  override setPlaying(playing: boolean): void {
    if (this.#audioState.playing === playing) {
      return;
    }
    this.#commitPatch({ playing });
  }

  override setMuted(muted: boolean): void {
    if (this.#audioState.muted === muted) {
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
    if (this.#audioState.volume === clamped && this.#audioState.muted === nextMuted) {
      return;
    }
    this.#commitPatch({ volume: clamped, muted: nextMuted });
  }

  override setCurrentTime(seconds: number): void {
    const clamped = Number.isFinite(seconds)
      ? Math.min(this.#audioState.duration, Math.max(0, Math.round(seconds)))
      : 0;
    if (this.#audioState.currentTime === clamped) {
      return;
    }
    this.#commitPatch({ currentTime: clamped });
  }

  override setDuration(duration: number): void {
    const safeDuration = Number.isFinite(duration) ? Math.max(1, duration) : 1;
    if (this.#audioState.duration === safeDuration) {
      return;
    }
    this.#commitPatch({ duration: safeDuration });
  }

  override setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.25, Math.min(4, rate));
    if (this.#audioState.playbackRate === clamped) {
      return;
    }
    this.#commitPatch({ playbackRate: clamped });
  }

  override setSeeking(seeking: boolean): void {
    if (this.#audioState.seeking === seeking) {
      return;
    }
    this.#commitPatch({ seeking });
  }

  setMuteAndRestoreVolume(nextMuted: boolean): void {
    let nextVolume = this.#audioState.volume;
    if (!nextMuted && nextVolume === 0) {
      nextVolume = this.#lastVolume > 0 ? this.#lastVolume : 1;
    }
    this.#commitPatch({ muted: nextMuted, volume: nextVolume });
  }

  setPlayHovered(playHovered: boolean): void {
    if (this.#audioState.playHovered === playHovered) {
      return;
    }
    this.#commitPatch({ playHovered });
  }

  setPlayPressed(playPressed: boolean): void {
    if (this.#audioState.playPressed === playPressed) {
      return;
    }
    this.#commitPatch({ playPressed });
  }

  setMuteHovered(muteHovered: boolean): void {
    if (this.#audioState.muteHovered === muteHovered) {
      return;
    }
    this.#commitPatch({ muteHovered });
  }

  setMutePressed(mutePressed: boolean): void {
    if (this.#audioState.mutePressed === mutePressed) {
      return;
    }
    this.#commitPatch({ mutePressed });
  }

  setRateHovered(rateHovered: boolean): void {
    if (this.#audioState.rateHovered === rateHovered) {
      return;
    }
    this.#commitPatch({ rateHovered });
  }

  setRatePressed(ratePressed: boolean): void {
    if (this.#audioState.ratePressed === ratePressed) {
      return;
    }
    this.#commitPatch({ ratePressed });
  }

  setVolumeFocused(volumeFocused: boolean): void {
    if (this.#audioState.volumeFocused === volumeFocused) {
      return;
    }
    this.#commitPatch({ volumeFocused });
  }

  setWaveformFocused(waveformFocused: boolean): void {
    if (this.#audioState.waveformFocused === waveformFocused) {
      return;
    }
    this.#commitPatch({ waveformFocused });
  }

  toggleShowRemaining(): void {
    this.#commitPatch({ showRemaining: !this.#audioState.showRemaining });
  }

  setMeasuredWaveWidth(width: number): void {
    const rounded = Math.round(width);
    if (rounded <= 0 || this.#audioState.measuredWaveWidth === rounded) {
      return;
    }
    this.#commitPatch({ measuredWaveWidth: rounded });
  }

  setHoverPreview(preview: AudioHoverPreview | null): void {
    const prev = this.#audioState.hoverPreview;
    if (prev === null && preview === null) {
      return;
    }
    if (
      prev !== null &&
      preview !== null &&
      prev.seconds === preview.seconds &&
      Math.abs(prev.ratio - preview.ratio) < 0.005
    ) {
      return;
    }
    this.#commitPatch({ hoverPreview: preview });
  }

  #commitPatch(patch: Partial<AudioPlayerState>): void {
    const next = AudioPlayerModel.#composeState({ ...this.#audioState, ...patch });
    this.#audioState = next;
    this.setState(next);
  }
}
