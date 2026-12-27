import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { VideoPrimitiveController } from "../controllers/video_primitive_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { VideoPrimitiveProps } from "../types/video_primitive_props.js";

export function VideoPrimitive(props: VideoPrimitiveProps): ReactElement {
  const {
    src,
    poster,
    captionsSrc,
    captionsLabel,
    captionsLang,
    playing,
    muted,
    volume,
    playbackRate,
    currentTime,
    captionsEnabled,
    loop,
    playsInline,
    ariaLabel,
    testId,
    style,
    onTimeUpdate,
    onEnded,
    onDurationChange,
    onCaptionChange,
    onPlayChange,
  } = props;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCaptionChangeRef = useRef(onCaptionChange);
  const onDurationChangeRef = useRef(onDurationChange);
  const onPlayChangeRef = useRef(onPlayChange);
  const captionRef = useRef("");
  const isCaptionReported = onCaptionChange !== undefined;
  // What the app counts on: what it asked for, or what it was told last.
  const isThoughtToPlayRef = useRef(false);

  useLayoutEffect(() => {
    onCaptionChangeRef.current = onCaptionChange;
    onDurationChangeRef.current = onDurationChange;
    onPlayChangeRef.current = onPlayChange;
  }, [onCaptionChange, onDurationChange, onPlayChange]);

  const reportPlaying = useCallback((): void => {
    const el = videoRef.current;
    if (el !== null && el.paused === isThoughtToPlayRef.current) {
      isThoughtToPlayRef.current = !el.paused;
      onPlayChangeRef.current?.(!el.paused);
    }
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || playing === undefined) {
      return;
    }
    isThoughtToPlayRef.current = playing;
    if (playing) {
      void VideoPrimitiveController.playSafely(el, reportPlaying);
    } else {
      el.pause();
    }
  }, [playing, reportPlaying, src]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || muted === undefined) {
      return;
    }
    el.muted = muted;
  }, [muted]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || volume === undefined) {
      return;
    }
    el.volume = VideoPrimitiveController.clampVolume(volume);
  }, [volume]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || playbackRate === undefined) {
      return;
    }
    // Another file would start with the default rate.
    el.defaultPlaybackRate = playbackRate;
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  // At once, before the browser reports that another file starts at its beginning.
  useLayoutEffect(() => {
    const el = videoRef.current;
    if (el === null || currentTime === undefined) {
      return;
    }
    if (VideoPrimitiveController.shouldSeek(el.currentTime, currentTime)) {
      el.currentTime = currentTime;
    }
  }, [currentTime]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null) {
      return undefined;
    }
    if (isCaptionReported) {
      return VideoPrimitiveController.takeOverCaptions(el, captionsEnabled === true);
    }
    if (captionsEnabled !== undefined) {
      VideoPrimitiveController.syncCaptionTracks(el, captionsEnabled);
    }
    return undefined;
  }, [captionsEnabled, isCaptionReported]);

  // Another video or file has other captions, also while nothing plays.
  useEffect(() => {
    const el = videoRef.current;
    if (el === null || !isCaptionReported) {
      return undefined;
    }
    return VideoPrimitiveController.watchCaptions(el, (text) => {
      if (captionRef.current !== text) {
        captionRef.current = text;
        onCaptionChangeRef.current?.(text);
      }
    });
  }, [captionsSrc, isCaptionReported, src]);

  // After an error, Safari and Firefox take a file for one that still plays.
  const handleError = useCallback((): void => {
    videoRef.current?.pause();
  }, []);

  const handleTimeUpdate = useCallback((): void => {
    const el = videoRef.current;
    if (el !== null) {
      onTimeUpdate?.(el.currentTime);
    }
  }, [onTimeUpdate]);

  const reportDuration = useCallback((): void => {
    const el = videoRef.current;
    if (el !== null && Number.isFinite(el.duration)) {
      onDurationChangeRef.current?.(el.duration);
    }
  }, []);

  // The length of a file in a page from the server can be known before React listens for it.
  useEffect(reportDuration, [reportDuration]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <video
      aria-label={ariaLabel}
      data-testid={testId}
      loop={loop}
      muted={muted}
      onDurationChange={onDurationChange !== undefined ? reportDuration : undefined}
      onEnded={onEnded}
      onError={handleError}
      onPause={reportPlaying}
      onPlay={reportPlaying}
      onTimeUpdate={onTimeUpdate !== undefined ? handleTimeUpdate : undefined}
      playsInline={playsInline ?? true}
      poster={poster}
      ref={videoRef}
      src={src}
      style={cssStyle}
      // Firefox makes every video a tab stop, also without controls of its own.
      tabIndex={-1}
    >
      <track
        default={captionsEnabled === true && !isCaptionReported}
        kind="captions"
        label={captionsLabel ?? "Captions"}
        src={captionsSrc}
        srcLang={captionsLang ?? "en"}
      />
    </video>
  );
}
