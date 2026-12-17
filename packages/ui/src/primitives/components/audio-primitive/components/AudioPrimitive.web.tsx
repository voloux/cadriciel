import { useCallback, useEffect, useRef } from "react";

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
  } = props;

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || playing === undefined) {
      return;
    }
    if (playing) {
      void AudioPrimitiveController.playSafely(el);
    } else {
      el.pause();
    }
  }, [playing, src]);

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
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const el = audioRef.current;
    if (el === null || currentTime === undefined) {
      return;
    }
    if (AudioPrimitiveController.shouldSeek(el.currentTime, currentTime)) {
      el.currentTime = currentTime;
    }
  }, [currentTime]);

  const handleTimeUpdate = useCallback((): void => {
    const el = audioRef.current;
    if (el !== null) {
      onTimeUpdate?.(el.currentTime);
    }
  }, [onTimeUpdate]);

  const handleDurationChange = useCallback((): void => {
    const el = audioRef.current;
    if (el !== null && Number.isFinite(el.duration)) {
      onDurationChange?.(el.duration);
    }
  }, [onDurationChange]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <audio
      aria-label={ariaLabel}
      data-testid={testId}
      loop={loop}
      muted={muted}
      onDurationChange={onDurationChange !== undefined ? handleDurationChange : undefined}
      onEnded={onEnded}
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
