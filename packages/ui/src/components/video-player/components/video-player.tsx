import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { formatAccessibleDuration } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextPrimitive,
  VideoPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useLongPress } from "../../../hooks/use-long-press.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatMediaClock } from "../utils/format-media-clock.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { VideoPlayerProps } from "../types/video-player-props.js";

interface VideoKeyEvent {
  readonly key: string;
  readonly defaultPrevented?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface ScrubPointerEvent {
  readonly clientX: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

const SKIP_SECONDS = 10;
const VOLUME_STEP = 0.1;
const FALLBACK_DURATION_SEC = 120;
const VIDEO_RATES: readonly number[] = [1, 1.25, 1.5, 2];

function getHostDocument(): Document | null | undefined {
  return "document" in globalThis ? globalThis.document : undefined;
}

async function runFullscreenOp(op: () => Promise<void> | void): Promise<void> {
  try {
    await op();
  } catch {
    // Ignore fullscreen rejections in restricted environments.
  }
}
function hasRequestFullscreen(
  node: unknown,
): node is { readonly requestFullscreen: () => Promise<void> | void } {
  return (
    typeof node === "object" &&
    node !== null &&
    "requestFullscreen" in node &&
    typeof node.requestFullscreen === "function"
  );
}

export function VideoPlayer(props: VideoPlayerProps): ReactElement {
  const {
    src,
    poster,
    title,
    durationSec,
    initialTimeSec = 0,
    captionsEnabled: initialCaptions = false,
    captionText,
    captionsSrc,
    captionsLabel,
    captionsLang,
    playbackRate: initialRate = 1,
    muted: initialMuted = false,
    onPlayChange,
    onTimeChange,
    onMuteChange,
    onCaptionsChange,
    onPlaybackRateChange,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const isRtl = config.layout.direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  // Without an explicit duration the timeline follows the media's own metadata; a fixed guess
  // would truncate the clock and make everything past it unreachable.
  const [mediaDurationSec, setMediaDurationSec] = useState<number | null>(null);
  const requestedDuration = durationSec ?? mediaDurationSec ?? FALLBACK_DURATION_SEC;
  const safeDuration = Number.isFinite(requestedDuration) ? Math.max(1, requestedDuration) : 1;
  const rootNodeRef = useRef<unknown>(null);
  const isScrubbingRef = useRef<boolean>(false);
  const pointerSeekHandledRef = useRef<boolean>(false);
  const isDraggingVolumeRef = useRef<boolean>(false);
  const lastVolumeRef = useRef<number>(1);
  const seekFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextTapRef = useRef<boolean>(false);

  const [playing, setPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(
    Number.isFinite(initialTimeSec) ? Math.min(safeDuration, Math.max(0, initialTimeSec)) : 0,
  );
  const [muted, setMuted] = useState<boolean>(initialMuted);
  const [volume, setVolume] = useState<number>(initialMuted ? 0 : 1);
  const [captionsOn, setCaptionsOn] = useState<boolean>(initialCaptions);
  const [rate, setRate] = useState<number>(initialRate);
  // `muted`, `captionsEnabled` and `playbackRate` seed the state and are followed again
  // whenever the parent changes them (for example a page-level "mute all").
  const [syncedMutedProp, setSyncedMutedProp] = useState<boolean>(initialMuted);
  if (syncedMutedProp !== initialMuted) {
    setSyncedMutedProp(initialMuted);
    setMuted(initialMuted);
    if (!initialMuted && volume === 0) {
      setVolume(1);
    }
  }
  const [syncedCaptionsProp, setSyncedCaptionsProp] = useState<boolean>(initialCaptions);
  if (syncedCaptionsProp !== initialCaptions) {
    setSyncedCaptionsProp(initialCaptions);
    setCaptionsOn(initialCaptions);
  }
  const [syncedRateProp, setSyncedRateProp] = useState<number>(initialRate);
  if (!Object.is(syncedRateProp, initialRate)) {
    setSyncedRateProp(initialRate);
    setRate(initialRate);
  }
  const [scrubFocused, setScrubFocused] = useState<boolean>(false);
  const [volumeFocused, setVolumeFocused] = useState<boolean>(false);
  const [isSpeedBoost, setIsSpeedBoost] = useState<boolean>(false);
  const [seekFlash, setSeekFlash] = useState<"back" | "forward" | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showRemaining, setShowRemaining] = useState<boolean>(false);
  const [hudHovered, setHudHovered] = useState<boolean>(false);
  const [seekHovered, setSeekHovered] = useState<boolean>(false);
  const [playPressed, setPlayPressed] = useState<boolean>(false);

  useEffect(
    () => () => {
      if (seekFlashTimerRef.current !== null) {
        clearTimeout(seekFlashTimerRef.current);
        seekFlashTimerRef.current = null;
      }
    },
    [],
  );

  const triggerSeekFlash = useCallback((dir: "back" | "forward"): void => {
    setSeekFlash(dir);
    if (seekFlashTimerRef.current !== null) {
      clearTimeout(seekFlashTimerRef.current);
    }
    seekFlashTimerRef.current = setTimeout(() => {
      seekFlashTimerRef.current = null;
      setSeekFlash(null);
    }, 650);
  }, []);

  const setRootRef = useCallback(
    (node: unknown): void => {
      rootNodeRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== undefined && ref !== null) {
        ref.current = node;
      }
    },
    [ref],
  );

  const effectiveVolume = muted ? 0 : volume;
  const isMuted = muted || volume === 0;

  const togglePlay = useCallback((): void => {
    tactile.trigger("impactLight");
    // Notify outside the state updater: updaters may run twice (StrictMode) or during render.
    const next = !playing;
    setPlaying(next);
    if (onPlayChange !== undefined) {
      onPlayChange(next);
    }
  }, [playing, onPlayChange, tactile]);

  const handleEnded = useCallback((): void => {
    setPlaying(false);
    if (onPlayChange !== undefined) {
      onPlayChange(false);
    }
  }, [onPlayChange]);

  const seekTo = useCallback(
    (nextSeconds: number): void => {
      const clamped = Number.isFinite(nextSeconds)
        ? Math.min(safeDuration, Math.max(0, Math.round(nextSeconds)))
        : 0;
      setCurrentTime(clamped);
      if (onTimeChange !== undefined) {
        onTimeChange(clamped);
      }
    },
    [safeDuration, onTimeChange],
  );

  const handleMediaTimeUpdate = useCallback(
    (nextTime: number): void => {
      const mediaTime = Math.round(nextTime);
      if (Number.isNaN(mediaTime) || mediaTime < 0) {
        return;
      }
      const clamped = Math.min(safeDuration, mediaTime);
      if (clamped === currentTime) {
        return;
      }
      setCurrentTime(clamped);
      // Playback progress is a time change too; without this a parent only ever hears about
      // manual seeks and cannot track or persist the position.
      if (onTimeChange !== undefined) {
        onTimeChange(clamped);
      }
    },
    [safeDuration, currentTime, onTimeChange],
  );

  const handleMediaDurationChange = useCallback((nextDuration: number): void => {
    if (Number.isFinite(nextDuration) && nextDuration > 0) {
      setMediaDurationSec(nextDuration);
    }
  }, []);

  const skipBy = useCallback(
    (delta: number): void => {
      tactile.trigger("selection");
      seekTo(currentTime + delta);
    },
    [currentTime, seekTo, tactile],
  );

  const viewportDoubleTap = useDoubleTap({
    onSingleTap: () => {
      togglePlay();
    },
    onDoubleTap: (zone) => {
      if (zone === "left") {
        const delta = isRtl ? SKIP_SECONDS : -SKIP_SECONDS;
        skipBy(delta);
        triggerSeekFlash(delta < 0 ? "back" : "forward");
        return;
      }
      if (zone === "right") {
        const delta = isRtl ? -SKIP_SECONDS : SKIP_SECONDS;
        skipBy(delta);
        triggerSeekFlash(delta < 0 ? "back" : "forward");
        return;
      }
      togglePlay();
    },
  });

  const viewportLongPress = useLongPress({
    onLongPress: () => {
      suppressNextTapRef.current = true;
      setIsSpeedBoost(true);
    },
  });

  const endSpeedBoost = useCallback((): void => {
    setIsSpeedBoost(false);
  }, []);

  // Logical (inline-start based) position of the pointer on a track, mirrored in RTL to match
  // the fill and thumb, which are laid out with logical properties.
  const resolvePointerRatio = useCallback(
    (event: ScrubPointerEvent): number | null => {
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0) {
        return null;
      }
      const physical = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      return isRtl ? 1 - physical : physical;
    },
    [isRtl],
  );

  const seekFromPointer = useCallback(
    (event: ScrubPointerEvent): boolean => {
      const ratio = resolvePointerRatio(event);
      if (ratio !== null) {
        seekTo(ratio * safeDuration);
        return true;
      }
      return false;
    },
    [resolvePointerRatio, safeDuration, seekTo],
  );

  const handleScrubClick = useCallback(
    (event: ScrubPointerEvent): void => {
      if (pointerSeekHandledRef.current) {
        // pointerdown already sought to this position; do not report the same seek twice.
        pointerSeekHandledRef.current = false;
        return;
      }
      if (!seekFromPointer(event)) {
        seekTo(Math.min(safeDuration, currentTime + SKIP_SECONDS));
      }
    },
    [seekFromPointer, safeDuration, currentTime, seekTo],
  );

  const handleScrubPointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      isScrubbingRef.current = true;
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      tactile.trigger("selection");
      pointerSeekHandledRef.current = seekFromPointer(event);
    },
    [seekFromPointer, tactile],
  );

  const handleScrubPointerMove = useCallback(
    (event: ScrubPointerEvent): void => {
      if (!isScrubbingRef.current) {
        return;
      }
      seekFromPointer(event);
    },
    [seekFromPointer],
  );

  const handleScrubPointerUp = useCallback((event: ScrubPointerEvent): void => {
    isScrubbingRef.current = false;
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }, []);

  const handleScrubKeyDown = useCallback(
    (event: VideoKeyEvent): void => {
      const incrementKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const decrementKey = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === incrementKey) {
        event.preventDefault();
        event.stopPropagation();
        skipBy(SKIP_SECONDS);
        return;
      }
      if (event.key === decrementKey) {
        event.preventDefault();
        event.stopPropagation();
        skipBy(-SKIP_SECONDS);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        event.stopPropagation();
        seekTo(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        event.stopPropagation();
        seekTo(safeDuration);
      }
    },
    [isRtl, skipBy, seekTo, safeDuration],
  );

  const commitVolume = useCallback(
    (nextRaw: number): void => {
      const clamped = Math.round(Math.max(0, Math.min(1, nextRaw)) * 100) / 100;
      setVolume(clamped);
      if (clamped > 0) {
        lastVolumeRef.current = clamped;
        if (muted) {
          setMuted(false);
          if (onMuteChange !== undefined) {
            onMuteChange(false);
          }
        }
      } else if (!muted) {
        setMuted(true);
        if (onMuteChange !== undefined) {
          onMuteChange(true);
        }
      }
    },
    [muted, onMuteChange],
  );

  const updateVolumeFromPointer = useCallback(
    (event: ScrubPointerEvent): void => {
      const ratio = resolvePointerRatio(event);
      if (ratio !== null) {
        commitVolume(ratio);
      }
    },
    [commitVolume, resolvePointerRatio],
  );

  const handleVolumePointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      isDraggingVolumeRef.current = true;
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      updateVolumeFromPointer(event);
    },
    [updateVolumeFromPointer],
  );

  const handleVolumePointerMove = useCallback(
    (event: ScrubPointerEvent): void => {
      if (!isDraggingVolumeRef.current) {
        return;
      }
      updateVolumeFromPointer(event);
    },
    [updateVolumeFromPointer],
  );

  const handleVolumePointerUp = useCallback((event: ScrubPointerEvent): void => {
    isDraggingVolumeRef.current = false;
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }, []);

  const handleVolumeKeyDown = useCallback(
    (event: VideoKeyEvent): void => {
      const incrementKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const decrementKey = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === "ArrowUp" || event.key === incrementKey) {
        event.preventDefault();
        event.stopPropagation();
        commitVolume(effectiveVolume + VOLUME_STEP);
        return;
      }
      if (event.key === "ArrowDown" || event.key === decrementKey) {
        event.preventDefault();
        event.stopPropagation();
        commitVolume(effectiveVolume - VOLUME_STEP);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        event.stopPropagation();
        commitVolume(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        event.stopPropagation();
        commitVolume(1);
      }
    },
    [isRtl, effectiveVolume, commitVolume],
  );

  const toggleMute = useCallback((): void => {
    const nextMuted = !isMuted;
    setMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(lastVolumeRef.current > 0 ? lastVolumeRef.current : 1);
    }
    if (onMuteChange !== undefined) {
      onMuteChange(nextMuted);
    }
  }, [isMuted, volume, onMuteChange]);

  const toggleFullscreen = useCallback((): void => {
    const doc = getHostDocument();
    if (doc === undefined || doc === null) {
      return;
    }
    const el = rootNodeRef.current;
    // Only leave fullscreen when this player owns it; another element (a second player, a
    // fullscreen app shell) being fullscreen is not ours to exit.
    if (doc.fullscreenElement !== null && doc.fullscreenElement === el) {
      if (typeof doc.exitFullscreen === "function") {
        void runFullscreenOp(async () => {
          await doc.exitFullscreen();
        });
      }
      setIsFullscreen(false);
      return;
    }
    if (hasRequestFullscreen(el)) {
      setIsFullscreen(true);
      void runFullscreenOp(async () => {
        try {
          await el.requestFullscreen();
        } finally {
          // A rejected request (for example an iframe without allowfullscreen) must not leave
          // the button stuck on "Exit fullscreen".
          setIsFullscreen(doc.fullscreenElement !== null && doc.fullscreenElement === el);
        }
      });
    }
  }, []);

  useEffect(() => {
    const doc = getHostDocument();
    if (doc === undefined || doc === null) {
      return undefined;
    }
    const onFullscreenChange = (): void => {
      setIsFullscreen(
        doc.fullscreenElement !== null && doc.fullscreenElement === rootNodeRef.current,
      );
    };
    doc.addEventListener("fullscreenchange", onFullscreenChange);
    return (): void => {
      doc.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  const toggleRemainingTime = useCallback((): void => {
    setShowRemaining((prev) => !prev);
  }, []);

  const toggleCaptions = useCallback((): void => {
    const next = !captionsOn;
    setCaptionsOn(next);
    if (onCaptionsChange !== undefined) {
      onCaptionsChange(next);
    }
  }, [captionsOn, onCaptionsChange]);

  const cycleRate = useCallback((): void => {
    const idx = VIDEO_RATES.indexOf(rate);
    const next = VIDEO_RATES[(idx + 1) % VIDEO_RATES.length] ?? 1;
    setRate(next);
    if (onPlaybackRateChange !== undefined) {
      onPlaybackRateChange(next);
    }
  }, [rate, onPlaybackRateChange]);

  const handleKeyDown = useCallback(
    (event: VideoKeyEvent): void => {
      // A focused control that already consumed the key (buttons activate on Space) must not
      // also toggle playback, and browser/app chords such as Ctrl/Cmd+F are not ours.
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
        togglePlay();
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        event.stopPropagation();
        toggleMute();
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        event.stopPropagation();
        toggleFullscreen();
        return;
      }
      const forwardKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const backwardKey = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === backwardKey) {
        event.preventDefault();
        event.stopPropagation();
        skipBy(-SKIP_SECONDS);
        return;
      }
      if (event.key === forwardKey) {
        event.preventDefault();
        event.stopPropagation();
        skipBy(SKIP_SECONDS);
      }
    },
    [isRtl, togglePlay, toggleMute, toggleFullscreen, skipBy],
  );

  const progressPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  // The chrome sits on top of arbitrary video frames, so it is always light-on-dark; take both
  // sides from the dark scheme's tokens so it keeps the brand's neutral tint and stays legible
  // in the light scheme (whose scrim is too thin to carry light text).
  const onMediaText = tokens.dark.foreground;
  const mediaSurfaceBg =
    scheme === "dark" ? schemeTokens.canvas : schemeTokens.ramps.neutral.step12;
  const mediaControlBg = tokens.dark.scrim;
  const mediaShadeSource = tokens.dark.canvas;

  const mediaOverlayColors = useMemo(() => {
    const oklch = parseColorToOklch(onMediaText);
    const shade = parseColorToOklch(mediaShadeSource);
    return {
      buttonHoverBg: formatColorWithAlpha(oklch, 0.16),
      trackBg: formatColorWithAlpha(oklch, 0.28),
      timeText: formatColorWithAlpha(oklch, 0.92),
      controlsShade: formatColorWithAlpha(shade, 0.78),
      thumbShadow: formatColorWithAlpha(shade, 0.45),
    };
  }, [onMediaText, mediaShadeSource]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      color: onMediaText,
      width: "100%",
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [onMediaText, style]);

  const iconBtnStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 32,
    height: 32,
    paddingInline: 6,
    borderRadius: tokens.radii.sm,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: onMediaText,
    cursor: "pointer",
  };

  return (
    <Box
      ariaLabel={ariaLabel ?? (title !== undefined ? `Video player: ${title}` : "Video player")}
      id={id}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => {
        setHudHovered(true);
      }}
      onPointerLeave={() => {
        setHudHovered(false);
      }}
      ref={setRootRef}
      role="region"
      tabIndex={0}
      testId={testId}
    >
      <SurfaceFrame radius={tokens.radii.lg} style={rootStyle} tier="raised">
        <Box
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            backgroundColor: mediaSurfaceBg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
          testId={testId !== undefined ? `${testId}-viewport` : undefined}
        >
          <VideoPrimitive
            captionsEnabled={captionsOn}
            captionsLabel={captionsLabel}
            captionsLang={captionsLang}
            captionsSrc={captionsSrc}
            currentTime={currentTime}
            muted={isMuted}
            onDurationChange={durationSec === undefined ? handleMediaDurationChange : undefined}
            onEnded={handleEnded}
            onTimeUpdate={handleMediaTimeUpdate}
            playbackRate={isSpeedBoost ? 2 : rate}
            playing={playing}
            playsInline
            poster={poster}
            src={src}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            testId={testId !== undefined ? `${testId}-video` : undefined}
            volume={effectiveVolume}
          />

          <Box
            ariaHidden
            onClick={(event) => {
              if (suppressNextTapRef.current) {
                suppressNextTapRef.current = false;
                return;
              }
              viewportDoubleTap.handleTap(event);
            }}
            onPointerCancel={(event) => {
              viewportLongPress.handlers.onPointerCancel(event);
              endSpeedBoost();
            }}
            onPointerDown={(event) => {
              // A long press that ended off the layer never produced the click that clears this
              // flag; a new gesture must not inherit it and lose its tap.
              suppressNextTapRef.current = false;
              viewportLongPress.handlers.onPointerDown(event);
            }}
            onPointerLeave={() => {
              viewportLongPress.handlers.onPointerLeave();
              endSpeedBoost();
            }}
            onPointerMove={viewportLongPress.handlers.onPointerMove}
            onPointerUp={(event) => {
              viewportLongPress.handlers.onPointerUp(event);
              endSpeedBoost();
            }}
            style={{
              position: "absolute",
              inset: 0,
              cursor: "pointer",
              touchAction: "manipulation",
            }}
            testId={testId !== undefined ? `${testId}-gesture-layer` : undefined}
          />

          {seekFlash !== null ? (
            <Box
              ariaLive="polite"
              role="status"
              style={{
                position: "absolute",
                top: "50%",
                insetInlineStart: seekFlash === "back" ? "20%" : undefined,
                insetInlineEnd: seekFlash === "forward" ? "20%" : undefined,
                transform: "translateY(-50%)",
                paddingInline: 12,
                paddingBlock: 6,
                borderRadius: tokens.radii.full,
                backgroundColor: mediaControlBg,
                pointerEvents: "none",
              }}
              testId={testId !== undefined ? `${testId}-seek-badge` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: onMediaText,
                }}
              >
                {seekFlash === "back" ? `-${String(SKIP_SECONDS)}s` : `+${String(SKIP_SECONDS)}s`}
              </TextPrimitive>
            </Box>
          ) : null}

          {isSpeedBoost ? (
            <Box
              ariaLive="polite"
              role="status"
              style={{
                position: "absolute",
                top: tokens.spacing["3"] ?? 12,
                left: "50%",
                transform: "translateX(-50%)",
                paddingInline: 10,
                paddingBlock: 4,
                borderRadius: tokens.radii.full,
                backgroundColor: mediaControlBg,
                pointerEvents: "none",
              }}
              testId={testId !== undefined ? `${testId}-speed-boost` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: onMediaText,
                }}
              >
                2x
              </TextPrimitive>
            </Box>
          ) : null}

          {title !== undefined ? (
            <Box
              style={{
                position: "absolute",
                top: tokens.spacing["3"] ?? 12,
                insetInlineStart: tokens.spacing["3"] ?? 12,
                paddingInline: tokens.spacing["2.5"] ?? 10,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                backgroundColor: mediaControlBg,
                opacity: playing && !hudHovered ? 0.72 : 1,
                transition: reducedMotion
                  ? undefined
                  : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-title` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.sm.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                  color: onMediaText,
                }}
              >
                {title}
              </TextPrimitive>
            </Box>
          ) : null}

          {captionsOn && (captionText !== undefined || captionsSrc === undefined) ? (
            <Box
              ariaLive="polite"
              role="status"
              style={{
                position: "absolute",
                bottom: 76,
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                backgroundColor: mediaControlBg,
                opacity: playing && !hudHovered ? 0.84 : 1,
                transition: reducedMotion
                  ? undefined
                  : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-captions` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  color: onMediaText,
                }}
              >
                {captionText ?? "Captions enabled"}
              </TextPrimitive>
            </Box>
          ) : null}

          <Box
            style={{
              position: "absolute",
              insetInline: 0,
              bottom: 0,
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingTop: 28,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBottom: tokens.spacing["2.5"] ?? 10,
              backgroundImage: `linear-gradient(to top, ${mediaOverlayColors.controlsShade}, transparent)`,
            }}
          >
            <Box
              ariaLabel="Seek timeline"
              ariaValueMax={safeDuration}
              ariaValueMin={0}
              ariaValueNow={currentTime}
              ariaValueText={formatAccessibleDuration(currentTime)}
              onBlur={() => {
                setScrubFocused(false);
              }}
              onClick={handleScrubClick}
              onFocus={() => {
                setScrubFocused(shouldShowFocusRing());
              }}
              onKeyDown={handleScrubKeyDown}
              onPointerCancel={handleScrubPointerUp}
              onPointerDown={handleScrubPointerDown}
              onPointerEnter={() => {
                setSeekHovered(true);
              }}
              onPointerLeave={() => {
                setSeekHovered(false);
              }}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              role="slider"
              style={{
                position: "relative",
                width: "100%",
                height: 16,
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
                touchAction: "none",
                borderRadius: tokens.radii.full,
                outline: "none",
                boxShadow: scrubFocused ? focusRingShadow : undefined,
              }}
              tabIndex={0}
              testId={testId !== undefined ? `${testId}-scrub` : undefined}
            >
              <Box
                style={{
                  position: "relative",
                  width: "100%",
                  height: seekHovered ? 6 : 4,
                  borderRadius: tokens.radii.full,
                  backgroundColor: mediaOverlayColors.trackBg,
                  overflow: "hidden",
                  transition: reducedMotion
                    ? undefined
                    : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
              >
                <Box
                  style={{
                    width: `${String(progressPercent)}%`,
                    height: "100%",
                    backgroundColor: schemeTokens.ramps.brand.step9,
                    borderRadius: tokens.radii.full,
                  }}
                />
              </Box>
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  insetInlineStart: `${String(progressPercent)}%`,
                  top: "50%",
                  width: 12,
                  height: 12,
                  borderRadius: tokens.radii.full,
                  backgroundColor: onMediaText,
                  boxShadow: `0 1px 4px ${mediaOverlayColors.thumbShadow}`,
                  transform: isRtl ? "translate(50%, -50%)" : "translate(-50%, -50%)",
                  opacity: seekHovered || scrubFocused ? 1 : 0,
                  pointerEvents: "none",
                  transition: reducedMotion
                    ? undefined
                    : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
              />
            </Box>

            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: tokens.spacing["2"] ?? 8,
                flexWrap: "wrap",
              }}
            >
              <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}>
                <PressablePrimitive
                  ariaLabel={playing ? "Pause video" : "Play video"}
                  ariaPressed={playing}
                  onPress={togglePlay}
                  onPressIn={() => {
                    setPlayPressed(true);
                  }}
                  onPressOut={() => {
                    setPlayPressed(false);
                  }}
                  style={{
                    ...iconBtnStyle,
                    transform:
                      playPressed && !reducedMotion && config.interaction.press.scale !== 1
                        ? `scale(${String(config.interaction.press.scale)})`
                        : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={testId !== undefined ? `${testId}-play-toggle` : undefined}
                  type="button"
                >
                  <Box
                    ariaHidden
                    as="span"
                    key={playing ? "pause" : "play"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: playing ? undefined : "translateX(1px)",
                      animation: reducedMotion
                        ? undefined
                        : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <Icon
                      color={onMediaText}
                      name={playing ? "pause-fill" : "play-fill"}
                      size={14}
                    />
                  </Box>
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel="Skip back 10 seconds"
                  onPress={() => {
                    skipBy(-SKIP_SECONDS);
                  }}
                  style={iconBtnStyle}
                  testId={testId !== undefined ? `${testId}-skip-back` : undefined}
                  type="button"
                >
                  <Icon color={onMediaText} name="skip-backward" size={14} />
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel="Skip forward 10 seconds"
                  onPress={() => {
                    skipBy(SKIP_SECONDS);
                  }}
                  style={iconBtnStyle}
                  testId={testId !== undefined ? `${testId}-skip-forward` : undefined}
                  type="button"
                >
                  <Icon color={onMediaText} name="skip-forward" size={14} />
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel={showRemaining ? "Show elapsed time" : "Show remaining time"}
                  ariaPressed={showRemaining}
                  onPress={toggleRemainingTime}
                  style={{
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    padding: 0,
                    marginInlineStart: 4,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                  testId={testId !== undefined ? `${testId}-time` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: mediaOverlayColors.timeText,
                    }}
                  >
                    {showRemaining
                      ? `-${formatMediaClock(Math.max(0, safeDuration - currentTime))} / ${formatMediaClock(safeDuration)}`
                      : `${formatMediaClock(currentTime)} / ${formatMediaClock(safeDuration)}`}
                  </TextPrimitive>
                </PressablePrimitive>
              </Box>

              <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}>
                <PressablePrimitive
                  ariaLabel={isMuted ? "Unmute video" : "Mute video"}
                  ariaPressed={isMuted}
                  onPress={toggleMute}
                  style={iconBtnStyle}
                  testId={testId !== undefined ? `${testId}-mute-toggle` : undefined}
                  type="button"
                >
                  <Icon
                    color={onMediaText}
                    name={isMuted ? "volume-mute" : "volume-up"}
                    size={14}
                  />
                </PressablePrimitive>

                <Box
                  ariaLabel="Volume"
                  ariaValueMax={1}
                  ariaValueMin={0}
                  ariaValueNow={effectiveVolume}
                  ariaValueText={`${String(Math.round(effectiveVolume * 100))}%`}
                  onBlur={() => {
                    setVolumeFocused(false);
                  }}
                  onClick={updateVolumeFromPointer}
                  onFocus={() => {
                    setVolumeFocused(shouldShowFocusRing());
                  }}
                  onKeyDown={handleVolumeKeyDown}
                  onPointerCancel={handleVolumePointerUp}
                  onPointerDown={handleVolumePointerDown}
                  onPointerMove={handleVolumePointerMove}
                  onPointerUp={handleVolumePointerUp}
                  role="slider"
                  style={{
                    // The 6px track alone is too thin to hit; the slider box is the pointer target.
                    position: "relative",
                    width: 64,
                    height: 16,
                    display: "flex",
                    alignItems: "center",
                    borderRadius: tokens.radii.full,
                    outline: "none",
                    boxShadow: volumeFocused ? focusRingShadow : undefined,
                    cursor: "pointer",
                    touchAction: "none",
                  }}
                  tabIndex={0}
                  testId={testId !== undefined ? `${testId}-volume` : undefined}
                >
                  <Box
                    style={{
                      width: "100%",
                      height: 6,
                      borderRadius: tokens.radii.full,
                      backgroundColor: mediaOverlayColors.trackBg,
                      overflow: "hidden",
                    }}
                  >
                    <Box
                      style={{
                        width: `${String(Math.round(effectiveVolume * 100))}%`,
                        height: "100%",
                        backgroundColor: schemeTokens.ramps.brand.step9,
                        borderRadius: tokens.radii.full,
                      }}
                    />
                  </Box>
                </Box>

                <PressablePrimitive
                  ariaLabel={captionsOn ? "Disable captions" : "Enable captions"}
                  ariaPressed={captionsOn}
                  onPress={toggleCaptions}
                  style={{
                    ...iconBtnStyle,
                    backgroundColor: captionsOn ? mediaOverlayColors.buttonHoverBg : "transparent",
                  }}
                  testId={testId !== undefined ? `${testId}-captions-toggle` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: onMediaText,
                      textDecoration: captionsOn ? "underline" : "none",
                    }}
                  >
                    CC
                  </TextPrimitive>
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel={`Playback speed ${String(rate)}x`}
                  onPress={cycleRate}
                  style={iconBtnStyle}
                  testId={testId !== undefined ? `${testId}-rate-toggle` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: onMediaText,
                    }}
                  >
                    {`${String(rate)}x`}
                  </TextPrimitive>
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  ariaPressed={isFullscreen}
                  onPress={toggleFullscreen}
                  style={iconBtnStyle}
                  testId={testId !== undefined ? `${testId}-fullscreen-toggle` : undefined}
                  type="button"
                >
                  <Icon
                    color={onMediaText}
                    name={isFullscreen ? "fullscreen-exit" : "arrows-fullscreen"}
                    size={14}
                  />
                </PressablePrimitive>
              </Box>
            </Box>
          </Box>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
