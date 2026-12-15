import { useCallback, useEffect, useRef } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { VideoPrimitiveProps } from "../types/video-primitive-props.js";

const SEEK_DRIFT_THRESHOLD = 0.5;

async function playSafely(el: HTMLMediaElement): Promise<void> {
  try {
    await el.play();
  } catch {
    // Ignore autoplay policy or interrupted playback rejections.
  }
}

function syncCaptionTracks(el: HTMLVideoElement, enabled: boolean): void {
  for (const track of el.textTracks) {
    track.mode = enabled ? "showing" : "hidden";
  }
}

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
  } = props;

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || playing === undefined) {
      return;
    }
    if (playing) {
      void playSafely(el);
    } else {
      el.pause();
    }
  }, [playing, src]);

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
    el.volume = Math.max(0, Math.min(1, volume));
  }, [volume]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || playbackRate === undefined) {
      return;
    }
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || currentTime === undefined) {
      return;
    }
    if (Math.abs(el.currentTime - currentTime) > SEEK_DRIFT_THRESHOLD) {
      el.currentTime = currentTime;
    }
  }, [currentTime]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || captionsEnabled === undefined) {
      return;
    }
    syncCaptionTracks(el, captionsEnabled);
  }, [captionsEnabled]);

  const handleTimeUpdate = useCallback((): void => {
    const el = videoRef.current;
    if (el !== null) {
      onTimeUpdate?.(el.currentTime);
    }
  }, [onTimeUpdate]);

  const handleDurationChange = useCallback((): void => {
    const el = videoRef.current;
    if (el !== null && Number.isFinite(el.duration)) {
      onDurationChange?.(el.duration);
    }
  }, [onDurationChange]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <video
      aria-label={ariaLabel}
      data-testid={testId}
      loop={loop}
      muted={muted}
      onDurationChange={onDurationChange !== undefined ? handleDurationChange : undefined}
      onEnded={onEnded}
      onTimeUpdate={onTimeUpdate !== undefined ? handleTimeUpdate : undefined}
      playsInline={playsInline ?? true}
      poster={poster}
      ref={videoRef}
      src={src}
      style={cssStyle}
    >
      <track
        default={captionsEnabled === true}
        kind="captions"
        label={captionsLabel ?? "Captions"}
        src={captionsSrc}
        srcLang={captionsLang ?? "en"}
      />
    </video>
  );
}
