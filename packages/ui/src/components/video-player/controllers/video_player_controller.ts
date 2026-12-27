import { MediaPlaybackController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController, ReleaseClickController } from "../../../shared/index.js";
import { videoPlaybackRates } from "../constants/video_playback_rates.js";
import { videoPlayerDefaults } from "../constants/video_player_defaults.js";
import { VideoPlayerModel } from "../models/video_player_model.js";

import type { ReleasedPointer } from "../../../shared/index.js";
import type { VideoKeyEvent } from "../types/video_key_event.js";
import type { VideoPlayerOptions } from "../types/video_player_options.js";
import type { VideoPlayerState } from "../types/video_player_state.js";
import type { VideoScrubPointerEvent } from "../types/video_scrub_pointer_event.js";

export class VideoPlayerController extends MediaPlaybackController<VideoPlayerModel> {
  readonly #releaseClick = new ReleaseClickController();
  readonly #releaseTap = new ReleaseClickController();
  #rootNode: unknown = null;
  #isScrubbing = false;
  #isDraggingVolume = false;
  #seekFlashTimer: ReturnType<typeof setTimeout> | null = null;
  #tapPointer: ReleasedPointer = {};
  #isStartReported = true;

  constructor(modelOrOptions?: VideoPlayerModel | VideoPlayerOptions) {
    super(
      modelOrOptions instanceof VideoPlayerModel
        ? modelOrOptions
        : new VideoPlayerModel(modelOrOptions),
    );
  }

  static #hasRequestFullscreen(
    node: unknown,
  ): node is { readonly requestFullscreen: () => Promise<void> | void } {
    return (
      typeof node === "object" &&
      node !== null &&
      "requestFullscreen" in node &&
      typeof node.requestFullscreen === "function"
    );
  }

  static #hasVideoFullscreen(
    node: unknown,
  ): node is { readonly webkitEnterFullscreen: () => void } {
    return (
      typeof node === "object" &&
      node !== null &&
      "webkitEnterFullscreen" in node &&
      typeof node.webkitEnterFullscreen === "function"
    );
  }

  /** An iPhone refuses a video of unknown size, so this tries again as soon as the size is known. */
  static #enterVideoFullscreen(
    video: HTMLVideoElement & { readonly webkitEnterFullscreen: () => void },
  ): void {
    try {
      video.webkitEnterFullscreen();
    } catch {
      if (video.readyState === 0) {
        const retry = (): void => {
          VideoPlayerController.#enterVideoFullscreen(video);
        };
        video.addEventListener("loadedmetadata", retry, { once: true });
      }
    }
  }

  static async #runFullscreenOp(op: () => Promise<void> | void): Promise<void> {
    try {
      await op();
    } catch {
      // Ignore fullscreen rejections in restricted environments.
    }
  }

  override getState(): Readonly<VideoPlayerState> {
    return this.model.getState();
  }

  syncOptions(options: VideoPlayerOptions): void {
    const { currentTime } = this.getState();
    this.model.syncOptions(options);
    this.#isStartReported &&= this.getState().currentTime === currentTime;
  }

  /** Tells the app at which time another file starts, unless the last one was there as well. */
  reportStart(onTimeChange?: (seconds: number) => void): void {
    if (!this.#isStartReported) {
      this.#isStartReported = true;
      onTimeChange?.(this.getState().currentTime);
    }
  }

  setRootNode(node: unknown): void {
    this.#rootNode = node;
  }

  setCaptionCue(text: string): void {
    this.model.setCaptionCue(text);
  }

  setWidth(width: number): void {
    this.model.setWidth(Math.round(width));
  }

  /** Follows a press on the picture, which may become a long press. */
  beginTap({ currentTarget, pointerId, pointerType }: ReleasedPointer): void {
    this.#releaseTap.end();
    this.#tapPointer = { currentTarget, pointerId, pointerType };
  }

  /** Call this when the press has become a long press. The click at its end is no tap. */
  suppressNextTap(): void {
    this.#releaseTap.expectAfterRelease(this.#tapPointer);
  }

  consumeSuppressNextTap(): boolean {
    return this.#releaseTap.consumeClick();
  }

  triggerSeekFlash(direction: "back" | "forward"): void {
    this.model.setSeekFlash(direction);
    if (this.#seekFlashTimer !== null) {
      clearTimeout(this.#seekFlashTimer);
    }
    this.#seekFlashTimer = setTimeout(() => {
      this.#seekFlashTimer = null;
      this.model.setSeekFlash(null);
    }, 650);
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

  seekTo(nextSeconds: number, onTimeChange?: (seconds: number) => void): void {
    const { currentTime, duration } = this.getState();
    const clamped = Number.isFinite(nextSeconds)
      ? Math.min(duration, Math.max(0, Math.round(nextSeconds)))
      : 0;
    this.model.setCurrentTime(clamped);
    if (clamped !== currentTime) {
      onTimeChange?.(clamped);
    }
  }

  handleMediaTimeUpdate(nextTime: number, onTimeChange?: (seconds: number) => void): void {
    const mediaTime = Math.round(nextTime);
    if (Number.isNaN(mediaTime) || mediaTime < 0) {
      return;
    }
    const state = this.getState();
    const clamped = Math.min(state.duration, mediaTime);
    if (clamped === state.currentTime) {
      return;
    }
    this.model.setCurrentTime(clamped);
    onTimeChange?.(clamped);
  }

  handleMediaDurationChange(nextDuration: number): void {
    if (Number.isFinite(nextDuration) && nextDuration > 0) {
      this.model.setDuration(nextDuration);
    }
  }

  skipBy(delta: number, onTimeChange?: (seconds: number) => void, onTactile?: () => void): void {
    onTactile?.();
    this.seekTo(this.getState().currentTime + delta, onTimeChange);
  }

  resolvePointerRatio(event: VideoScrubPointerEvent): number | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return null;
    }
    const physical = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return this.getState().isRtl ? 1 - physical : physical;
  }

  seekFromPointer(
    event: VideoScrubPointerEvent,
    onTimeChange?: (seconds: number) => void,
  ): boolean {
    const ratio = this.resolvePointerRatio(event);
    if (ratio !== null) {
      this.seekTo(ratio * this.getState().duration, onTimeChange);
      return true;
    }
    return false;
  }

  handleScrubClick(event: VideoScrubPointerEvent, onTimeChange?: (seconds: number) => void): void {
    if (this.#releaseClick.consumeClick()) {
      return;
    }
    // The click of a screen reader has no place on the track.
    if (event.detail === 0 || !this.seekFromPointer(event, onTimeChange)) {
      const state = this.getState();
      this.seekTo(
        Math.min(state.duration, state.currentTime + videoPlayerDefaults.skipSeconds),
        onTimeChange,
      );
    }
  }

  handleScrubPointerDown(
    event: VideoScrubPointerEvent,
    onTimeChange?: (seconds: number) => void,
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
    this.seekFromPointer(event, onTimeChange);
  }

  handleScrubPointerMove(
    event: VideoScrubPointerEvent,
    onTimeChange?: (seconds: number) => void,
  ): void {
    if (!this.#isScrubbing) {
      return;
    }
    this.seekFromPointer(event, onTimeChange);
  }

  handleScrubPointerUp(event: VideoScrubPointerEvent): void {
    // The press has gone to its place already, wherever that is known.
    if (this.#isScrubbing && this.resolvePointerRatio(event) !== null) {
      this.#releaseClick.expect(event);
    }
    this.#isScrubbing = false;
    this.model.setSeeking(false);
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }

  handleScrubKeyDown(
    event: VideoKeyEvent,
    onTimeChange?: (seconds: number) => void,
    onTactile?: () => void,
  ): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const state = this.getState();
    const incrementKey = state.isRtl ? "ArrowLeft" : "ArrowRight";
    const decrementKey = state.isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === incrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.skipBy(videoPlayerDefaults.skipSeconds, onTimeChange, onTactile);
      return;
    }
    if (event.key === decrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.skipBy(-videoPlayerDefaults.skipSeconds, onTimeChange, onTactile);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(0, onTimeChange);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      this.seekTo(state.duration, onTimeChange);
    }
  }

  commitVolume(nextRaw: number, onMuteChange?: (muted: boolean) => void): void {
    const wasMuted = this.getState().muted;
    const clamped = Math.round(Math.max(0, Math.min(1, nextRaw)) * 100) / 100;
    this.model.setVolume(clamped);
    const nextMuted = clamped === 0;
    if (wasMuted !== nextMuted) {
      onMuteChange?.(nextMuted);
    }
  }

  updateVolumeFromPointer(
    event: VideoScrubPointerEvent,
    onMuteChange?: (muted: boolean) => void,
  ): void {
    const ratio = this.resolvePointerRatio(event);
    if (ratio !== null) {
      this.commitVolume(ratio, onMuteChange);
    }
  }

  handleVolumePointerDown(
    event: VideoScrubPointerEvent,
    onMuteChange?: (muted: boolean) => void,
  ): void {
    if (DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#isDraggingVolume = true;
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.updateVolumeFromPointer(event, onMuteChange);
  }

  handleVolumePointerMove(
    event: VideoScrubPointerEvent,
    onMuteChange?: (muted: boolean) => void,
  ): void {
    if (!this.#isDraggingVolume) {
      return;
    }
    this.updateVolumeFromPointer(event, onMuteChange);
  }

  handleVolumePointerUp(event: VideoScrubPointerEvent): void {
    this.#isDraggingVolume = false;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }

  handleVolumeKeyDown(event: VideoKeyEvent, onMuteChange?: (muted: boolean) => void): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const state = this.getState();
    const incrementKey = state.isRtl ? "ArrowLeft" : "ArrowRight";
    const decrementKey = state.isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === "ArrowUp" || event.key === incrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(state.effectiveVolume + videoPlayerDefaults.volumeStep, onMuteChange);
      return;
    }
    if (event.key === "ArrowDown" || event.key === decrementKey) {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(state.effectiveVolume - videoPlayerDefaults.volumeStep, onMuteChange);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(0, onMuteChange);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      this.commitVolume(1, onMuteChange);
    }
  }

  toggleMuteWithCallback(onMuteChange?: (muted: boolean) => void): void {
    const nextMuted = !this.getState().isMuted;
    this.model.setMuteAndRestoreVolume(nextMuted);
    onMuteChange?.(nextMuted);
  }

  toggleCaptions(onCaptionsChange?: (enabled: boolean) => void): void {
    const next = !this.getState().captionsOn;
    this.model.setCaptionsOn(next);
    onCaptionsChange?.(next);
  }

  cycleRate(onPlaybackRateChange?: (rate: number) => void): void {
    const idx = videoPlaybackRates.indexOf(this.getState().playbackRate);
    const next = videoPlaybackRates[(idx + 1) % videoPlaybackRates.length] ?? 1;
    this.model.setPlaybackRate(next);
    onPlaybackRateChange?.(next);
  }

  toggleRemainingTime(): void {
    this.model.toggleShowRemaining();
  }

  toggleFullscreen(): void {
    const doc = DomInteractionController.getHostDocument();
    if (doc === undefined) {
      return;
    }
    const el = this.#rootNode;
    if (doc.fullscreenElement !== null && doc.fullscreenElement === el) {
      if (typeof doc.exitFullscreen === "function") {
        void VideoPlayerController.#runFullscreenOp(async () => {
          await doc.exitFullscreen();
        });
      }
      this.model.setIsFullscreen(false);
      return;
    }
    if (VideoPlayerController.#hasRequestFullscreen(el)) {
      this.model.setIsFullscreen(true);
      void VideoPlayerController.#runFullscreenOp(async () => {
        try {
          await el.requestFullscreen();
        } finally {
          this.model.setIsFullscreen(
            doc.fullscreenElement !== null && doc.fullscreenElement === el,
          );
        }
      });
      return;
    }
    // An iPhone shows only the video itself in fullscreen, with the controls of the system.
    const video = DomInteractionController.isHtmlElement(el) ? el.querySelector("video") : null;
    if (VideoPlayerController.#hasVideoFullscreen(video)) {
      VideoPlayerController.#enterVideoFullscreen(video);
    }
  }

  handleRootKeyDown(
    event: VideoKeyEvent,
    callbacks: {
      readonly onPlayChange?: ((playing: boolean) => void) | undefined;
      readonly onMuteChange?: ((muted: boolean) => void) | undefined;
      readonly onTimeChange?: ((seconds: number) => void) | undefined;
      readonly onPlayTactile: () => void;
      readonly onSkipTactile: () => void;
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
    if (event.key === " " || event.key === "Spacebar" || event.key === "k" || event.key === "K") {
      event.preventDefault();
      event.stopPropagation();
      this.togglePlayWithCallback(callbacks.onPlayChange, callbacks.onPlayTactile);
      return;
    }
    if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      event.stopPropagation();
      this.toggleMuteWithCallback(callbacks.onMuteChange);
      return;
    }
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      event.stopPropagation();
      this.toggleFullscreen();
      return;
    }
    const isRtl = this.getState().isRtl;
    const forwardKey = isRtl ? "ArrowLeft" : "ArrowRight";
    const backwardKey = isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === backwardKey) {
      event.preventDefault();
      event.stopPropagation();
      this.skipBy(
        -videoPlayerDefaults.skipSeconds,
        callbacks.onTimeChange,
        callbacks.onSkipTactile,
      );
      return;
    }
    if (event.key === forwardKey) {
      event.preventDefault();
      event.stopPropagation();
      this.skipBy(videoPlayerDefaults.skipSeconds, callbacks.onTimeChange, callbacks.onSkipTactile);
    }
  }

  setScrubFocused(focused: boolean): void {
    this.model.setScrubFocused(focused);
  }

  setVolumeFocused(focused: boolean): void {
    this.model.setVolumeFocused(focused);
  }

  setIsSpeedBoost(active: boolean): void {
    this.model.setIsSpeedBoost(active);
  }

  setHudHovered(hovered: boolean): void {
    this.model.setHudHovered(hovered);
  }

  setSeekHovered(hovered: boolean): void {
    this.model.setSeekHovered(hovered);
  }

  setPlayPressed(pressed: boolean): void {
    this.model.setPlayPressed(pressed);
  }

  protected override onMount(): void {
    const doc = DomInteractionController.getHostDocument();
    if (doc === undefined) {
      return;
    }
    const onFullscreenChange = (): void => {
      this.model.setIsFullscreen(
        doc.fullscreenElement !== null && doc.fullscreenElement === this.#rootNode,
      );
    };
    doc.addEventListener("fullscreenchange", onFullscreenChange);
    this.registerDisposable(() => {
      doc.removeEventListener("fullscreenchange", onFullscreenChange);
    });
  }

  protected override onUnmount(): void {
    this.#releaseClick.end();
    this.#releaseTap.end();
    if (this.#seekFlashTimer !== null) {
      clearTimeout(this.#seekFlashTimer);
      this.#seekFlashTimer = null;
    }
  }
}
