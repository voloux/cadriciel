import { MediaPlaybackController, isBrowserShortcut, matchesShortcutKey } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController, ReleaseClickController } from "../../../shared/index.js";
import { audioPlaybackRates } from "../constants/audio_playback_rates.js";
import { audioPlayerDefaults } from "../constants/audio_player_defaults.js";
import { AudioPlayerModel } from "../models/audio_player_model.js";

import type { AudioKeyEvent } from "../types/audio_key_event.js";
import type { AudioPlayerOptions } from "../types/audio_player_options.js";
import type { AudioPlayerState } from "../types/audio_player_state.js";
import type { AudioScrubEvent } from "../types/audio_scrub_event.js";

export class AudioPlayerController extends MediaPlaybackController<AudioPlayerModel> {
  readonly #releaseClick = new ReleaseClickController();
  #isScrubbing = false;
  #isDraggingVolume = false;

  constructor(modelOrOptions?: AudioPlayerModel | AudioPlayerOptions) {
    super(
      modelOrOptions instanceof AudioPlayerModel
        ? modelOrOptions
        : new AudioPlayerModel(modelOrOptions),
    );
  }

  override getState(): Readonly<AudioPlayerState> {
    return this.model.getState();
  }

  syncOptions(options: AudioPlayerOptions): void {
    this.model.syncOptions(options);
  }

  seekTo(nextSec: number, onSeek?: (seconds: number) => void): void {
    const { currentTime, duration } = this.getState();
    const clamped = Number.isFinite(nextSec)
      ? Math.min(duration, Math.max(0, Math.round(nextSec)))
      : 0;
    this.model.setCurrentTime(clamped);
    if (clamped !== currentTime) {
      onSeek?.(clamped);
    }
  }

  handleMediaTimeUpdate(nextTime: number): void {
    const mediaTime = Math.round(nextTime);
    if (!Number.isNaN(mediaTime) && mediaTime >= 0) {
      this.model.setCurrentTime(mediaTime);
    }
  }

  togglePlayWithCallback(onPlayChange?: (playing: boolean) => void, onTactile?: () => void): void {
    onTactile?.();
    const next = !this.getState().playing;
    this.model.setPlaying(next);
    onPlayChange?.(next);
  }

  /** Follows a playback that starts or stops without the controls, as in a phone call. */
  handleMediaPlayChange(playing: boolean, onPlayChange?: (playing: boolean) => void): void {
    if (this.getState().playing !== playing) {
      this.model.setPlaying(playing);
      onPlayChange?.(playing);
    }
  }

  cycleRate(onPlaybackRateChange?: (rate: number) => void, onTactile?: () => void): void {
    onTactile?.();
    const currentIdx = audioPlaybackRates.indexOf(this.getState().playbackRate);
    const nextRate = audioPlaybackRates[(currentIdx + 1) % audioPlaybackRates.length] ?? 1;
    this.model.setPlaybackRate(nextRate);
    onPlaybackRateChange?.(nextRate);
  }

  resolvePointerRatio(event: AudioScrubEvent): number | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return null;
    }
    const physical = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return this.getState().isRtl ? 1 - physical : physical;
  }

  seekFromPointer(event: AudioScrubEvent, onSeek?: (seconds: number) => void): boolean {
    const ratio = this.resolvePointerRatio(event);
    if (ratio !== null) {
      this.seekTo(ratio * this.getState().duration, onSeek);
      return true;
    }
    return false;
  }

  handleWaveformClick(event: AudioScrubEvent, onSeek?: (seconds: number) => void): void {
    if (this.#releaseClick.consumeClick()) {
      return;
    }
    // The click of a screen reader has no place on the track.
    if (event.detail === 0 || !this.seekFromPointer(event, onSeek)) {
      const state = this.getState();
      this.seekTo(
        Math.min(state.duration, Math.round(state.currentTime + state.duration * 0.1)),
        onSeek,
      );
    }
  }

  handleWaveformPointerDown(
    event: AudioScrubEvent,
    onSeek?: (seconds: number) => void,
    onTactile?: () => void,
  ): void {
    if (DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#releaseClick.end();
    this.#isScrubbing = true;
    this.model.setSeeking(true);
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    onTactile?.();
    this.seekFromPointer(event, onSeek);
  }

  handleWaveformPointerMove(event: AudioScrubEvent, onSeek?: (seconds: number) => void): void {
    const ratio = this.resolvePointerRatio(event);
    if (ratio !== null) {
      const seconds = Math.round(ratio * this.getState().duration);
      this.model.setHoverPreview({ ratio, seconds });
    }
    if (!this.#isScrubbing) {
      return;
    }
    this.seekFromPointer(event, onSeek);
  }

  handleWaveformPointerLeave(): void {
    this.model.setHoverPreview(null);
  }

  handleWaveformPointerUp(event: AudioScrubEvent): void {
    // The press has gone to its place already, wherever that is known.
    if (this.#isScrubbing && this.resolvePointerRatio(event) !== null) {
      this.#releaseClick.expect(event);
    }
    this.#isScrubbing = false;
    this.model.setSeeking(false);
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }

  commitVolume(nextRaw: number): void {
    this.model.setVolume(nextRaw);
  }

  updateVolumeFromPointer(event: AudioScrubEvent): void {
    const ratio = this.resolvePointerRatio(event);
    if (ratio !== null) {
      this.commitVolume(ratio);
    }
  }

  handleVolumePointerDown(event: AudioScrubEvent): void {
    if (DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#isDraggingVolume = true;
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.updateVolumeFromPointer(event);
  }

  handleVolumePointerMove(event: AudioScrubEvent): void {
    if (!this.#isDraggingVolume) {
      return;
    }
    this.updateVolumeFromPointer(event);
  }

  handleVolumePointerUp(event: AudioScrubEvent): void {
    this.#isDraggingVolume = false;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }

  handleVolumeKeyDown(event: AudioKeyEvent): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const state = this.getState();
    const incrementKey = state.isRtl ? "ArrowLeft" : "ArrowRight";
    const decrementKey = state.isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === "ArrowUp" || event.key === incrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(state.effectiveVolume + audioPlayerDefaults.volumeStep);
      return;
    }
    if (event.key === "ArrowDown" || event.key === decrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(state.effectiveVolume - audioPlayerDefaults.volumeStep);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(1);
    }
  }

  toggleMuteWithTactile(onTactile?: () => void): void {
    onTactile?.();
    this.model.setMuteAndRestoreVolume(!this.getState().isMuted);
  }

  handleRootKeyDown(
    event: AudioKeyEvent,
    callbacks: {
      readonly onPlayChange?: ((playing: boolean) => void) | undefined;
      readonly onPlayTactile: () => void;
      readonly onMuteTactile: () => void;
    },
  ): void {
    if (
      event.defaultPrevented === true ||
      event.metaKey === true ||
      event.ctrlKey === true ||
      event.altKey === true
    ) {
      return;
    }
    if (event.key === " " || event.key === "Spacebar" || matchesShortcutKey(event, "k")) {
      event.preventDefault();
      event.stopPropagation();
      this.togglePlayWithCallback(callbacks.onPlayChange, callbacks.onPlayTactile);
      return;
    }
    if (matchesShortcutKey(event, "m")) {
      event.preventDefault();
      event.stopPropagation();
      this.toggleMuteWithTactile(callbacks.onMuteTactile);
    }
  }

  handleSliderKeyDown(event: AudioKeyEvent, onSeek?: (seconds: number) => void): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const state = this.getState();
    const incrementKey = state.isRtl ? "ArrowLeft" : "ArrowRight";
    const decrementKey = state.isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === incrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(state.currentTime + audioPlayerDefaults.seekStepSec, onSeek);
      return;
    }
    if (event.key === decrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(state.currentTime - audioPlayerDefaults.seekStepSec, onSeek);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(0, onSeek);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(state.duration, onSeek);
    }
  }

  toggleRemainingTime(): void {
    this.model.toggleShowRemaining();
  }

  setMeasuredWaveWidth(width: number): void {
    this.model.setMeasuredWaveWidth(width);
  }

  setPlayHovered(hovered: boolean): void {
    this.model.setPlayHovered(hovered);
  }

  setPlayPressed(pressed: boolean): void {
    this.model.setPlayPressed(pressed);
  }

  setMuteHovered(hovered: boolean): void {
    this.model.setMuteHovered(hovered);
  }

  setMutePressed(pressed: boolean): void {
    this.model.setMutePressed(pressed);
  }

  setRateHovered(hovered: boolean): void {
    this.model.setRateHovered(hovered);
  }

  setRatePressed(pressed: boolean): void {
    this.model.setRatePressed(pressed);
  }

  setVolumeFocused(focused: boolean): void {
    this.model.setVolumeFocused(focused);
  }

  setWaveformFocused(focused: boolean): void {
    this.model.setWaveformFocused(focused);
  }

  protected override onUnmount(): void {
    this.#releaseClick.end();
  }
}
