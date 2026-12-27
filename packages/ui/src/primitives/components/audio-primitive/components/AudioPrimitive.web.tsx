import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { AudioPrimitiveController } from "../controllers/audio_primitive_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { AudioPrimitiveProps } from "../types/audio_primitive_props.js";

export function AudioPrimitive(props: AudioPrimitiveProps): ReactElement {
  const {
    src,
    playing,
    muted,
    volume,
    playbackRate,
    currentTime,
    loop,
    preload,
    ariaLabel,
    testId,
    style,
    onTimeUpdate,
    onEnded,
    onDurationChange,
    onPlayChange,
  } = props;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onDurationChangeRef = useRef(onDurationChange);
  const onPlayChangeRef = useRef(onPlayChange);
  // What the app counts on: what it asked for, or what it was told last.
  const isThoughtToPlayRef = useRef(false);

  useLayoutEffect(() => {
    onDurationChangeRef.current = onDurationChange;
    onPlayChangeRef.current = onPlayChange;
  }, [onDurationChange, onPlayChange]);

  const reportPlaying = useCallback((): void => {
    const el = audioRef.current;
    if (el !== null && el.paused === isThoughtToPlayRef.current) {
      isThoughtToPlayRef.current = !el.paused;
      onPlayChangeRef.current?.(!el.paused);
    }
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || playing === undefined) {
      return;
    }
    isThoughtToPlayRef.current = playing;
    if (playing) {
      void AudioPrimitiveController.playSafely(el, reportPlaying);
    } else {
      el.pause();
    }
  }, [playing, reportPlaying, src]);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || muted === undefined) {
      return;
    }
    el.muted = muted;
  }, [muted]);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || volume === undefined) {
      return;
    }
    el.volume = AudioPrimitiveController.clampVolume(volume);
  }, [volume]);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || playbackRate === undefined) {
      return;
    }
    // Another file would start with the default rate.
    el.defaultPlaybackRate = playbackRate;
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  // At once, before the browser reports that another file starts at its beginning.
  useLayoutEffect(() => {
    const el = audioRef.current;
    if (el === null || currentTime === undefined) {
      return;
    }
    if (AudioPrimitiveController.shouldSeek(el.currentTime, currentTime)) {
      el.currentTime = currentTime;
    }
  }, [currentTime]);

  // After an error, Safari and Firefox take a file for one that still plays.
  const handleError = useCallback((): void => {
    audioRef.current?.pause();
  }, []);

  const handleTimeUpdate = useCallback((): void => {
    const el = audioRef.current;
    if (el !== null) {
      onTimeUpdate?.(el.currentTime);
    }
  }, [onTimeUpdate]);

  const reportDuration = useCallback((): void => {
    const el = audioRef.current;
    if (el !== null && Number.isFinite(el.duration)) {
      onDurationChangeRef.current?.(el.duration);
    }
  }, []);

  // The length of a file in a page from the server can be known before React listens for it.
  useEffect(reportDuration, [reportDuration]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <audio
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
      preload={preload}
      ref={audioRef}
      src={src}
      style={cssStyle}
    >
      <track kind="captions" />
    </audio>
  );
}
