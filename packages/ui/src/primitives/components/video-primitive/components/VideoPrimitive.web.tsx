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
  } = props;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCaptionChangeRef = useRef(onCaptionChange);
  const captionRef = useRef("");
  const isCaptionReported = onCaptionChange !== undefined;

  useLayoutEffect(() => {
    onCaptionChangeRef.current = onCaptionChange;
  }, [onCaptionChange]);

  useEffect(() => {
    const el = videoRef.current;
    if (el === null || playing === undefined) {
      return;
    }
    if (playing) {
      void VideoPrimitiveController.playSafely(el);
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
    el.volume = VideoPrimitiveController.clampVolume(volume);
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
        default={captionsEnabled === true && !isCaptionReported}
        kind="captions"
        label={captionsLabel ?? "Captions"}
        src={captionsSrc}
        srcLang={captionsLang ?? "en"}
      />
    </video>
  );
}
