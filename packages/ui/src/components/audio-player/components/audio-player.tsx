import { useCallback, useMemo, useRef, useState } from "react";

import { formatAccessibleDuration } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  AudioPrimitive,
  Box,
  MeasuredView,
  PressablePrimitive,
  Icon,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatMediaClock } from "../../video-player/utils/format-media-clock.js";
import { audioPlaybackRates } from "../constants/audio-playback-rates.js";
import { buildWaveformPaths } from "../utils/build-waveform-paths.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AudioPlayerProps } from "../types/audio-player-props.js";

interface AudioKeyEvent {
  readonly key: string;
  readonly defaultPrevented?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface AudioScrubEvent {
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

const SEEK_STEP_SEC = 5;
const DOUBLE_TAP_SKIP_SEC = 10;
const VOLUME_STEP = 0.1;

const DEFAULT_WAVEFORM: readonly number[] = [
  0.25, 0.5, 0.72, 0.4, 0.85, 0.65, 0.35, 0.9, 0.78, 0.48, 0.6, 0.82, 0.42, 0.68, 0.52, 0.3, 0.74,
  0.58, 0.44, 0.28,
];

export function AudioPlayer(props: AudioPlayerProps): ReactElement {
  const {
    src,
    title,
    artist,
    durationSec,
    currentTimeSec: controlledTime,
    waveform = DEFAULT_WAVEFORM,
    variant = "expanded",
    playbackRate: initialRate = 1,
    onPlayChange,
    onSeek,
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

  const safeDuration = Number.isFinite(durationSec) ? Math.max(1, durationSec) : 1;
  const clampTime = (value: number): number =>
    Number.isFinite(value) ? Math.min(safeDuration, Math.max(0, value)) : 0;
  const isScrubbingRef = useRef<boolean>(false);
  const pointerSeekHandledRef = useRef<boolean>(false);
  const isDraggingVolumeRef = useRef<boolean>(false);
  const lastVolumeRef = useRef<number>(1);

  const [playing, setPlaying] = useState<boolean>(false);
  const [playHovered, setPlayHovered] = useState<boolean>(false);
  const [playPressed, setPlayPressed] = useState<boolean>(false);
  const playMotion = usePressMotion({
    pressed: playPressed,
    hovered: playHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const [muteHovered, setMuteHovered] = useState<boolean>(false);
  const [mutePressed, setMutePressed] = useState<boolean>(false);
  const [volumeFocused, setVolumeFocused] = useState<boolean>(false);
  const [waveformFocused, setWaveformFocused] = useState<boolean>(false);
  const muteMotion = usePressMotion({
    pressed: mutePressed,
    hovered: muteHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const [rateHovered, setRateHovered] = useState<boolean>(false);
  const [ratePressed, setRatePressed] = useState<boolean>(false);
  const rateMotion = usePressMotion({
    pressed: ratePressed,
    hovered: rateHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  // `currentTimeSec` positions the playhead whenever it changes; between changes the media
  // element drives the clock. There is no time-progress callback, so a strictly controlled
  // value would freeze the clock and waveform for the whole playback.
  const [timeSec, setTimeSec] = useState<number>(clampTime(controlledTime ?? 0));
  const [syncedTimeProp, setSyncedTimeProp] = useState<number | undefined>(controlledTime);
  if (!Object.is(syncedTimeProp, controlledTime)) {
    setSyncedTimeProp(controlledTime);
    if (controlledTime !== undefined) {
      setTimeSec(clampTime(controlledTime));
    }
  }
  const [rate, setRate] = useState<number>(initialRate);
  const [syncedRateProp, setSyncedRateProp] = useState<number>(initialRate);
  if (!Object.is(syncedRateProp, initialRate)) {
    setSyncedRateProp(initialRate);
    setRate(initialRate);
  }
  const [muted, setMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [showRemaining, setShowRemaining] = useState<boolean>(false);
  const [measuredWaveWidth, setMeasuredWaveWidth] = useState<number | null>(null);
  const [hoverPreview, setHoverPreview] = useState<{
    readonly ratio: number;
    readonly seconds: number;
  } | null>(null);

  const effectiveVolume = muted ? 0 : volume;
  const isMuted = muted || volume === 0;

  const activeTime = Math.min(safeDuration, timeSec);
  const progressRatio = activeTime / safeDuration;

  const seekTo = useCallback(
    (nextSec: number): void => {
      const clamped = Number.isFinite(nextSec)
        ? Math.min(safeDuration, Math.max(0, Math.round(nextSec)))
        : 0;
      setTimeSec(clamped);
      if (onSeek !== undefined) {
        onSeek(clamped);
      }
    },
    [safeDuration, onSeek],
  );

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

  const cycleRate = useCallback((): void => {
    tactile.trigger("selection");
    const currentIdx = audioPlaybackRates.indexOf(rate);
    const nextRate = audioPlaybackRates[(currentIdx + 1) % audioPlaybackRates.length] ?? 1;
    setRate(nextRate);
    if (onPlaybackRateChange !== undefined) {
      onPlaybackRateChange(nextRate);
    }
  }, [rate, onPlaybackRateChange, tactile]);

  // Logical (inline-start based) position of the pointer on a track, mirrored in RTL to match
  // the fill, playhead and thumb, which are laid out with logical properties.
  const resolvePointerRatio = useCallback(
    (event: AudioScrubEvent): number | null => {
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
    (event: AudioScrubEvent): boolean => {
      const ratio = resolvePointerRatio(event);
      if (ratio !== null) {
        seekTo(ratio * safeDuration);
        return true;
      }
      return false;
    },
    [resolvePointerRatio, safeDuration, seekTo],
  );

  const waveformDoubleTap = useDoubleTap({
    onDoubleTap: (zone) => {
      if (zone === "left") {
        tactile.trigger("selection");
        seekTo(activeTime + (isRtl ? DOUBLE_TAP_SKIP_SEC : -DOUBLE_TAP_SKIP_SEC));
        return;
      }
      if (zone === "right") {
        tactile.trigger("selection");
        seekTo(activeTime + (isRtl ? -DOUBLE_TAP_SKIP_SEC : DOUBLE_TAP_SKIP_SEC));
      }
    },
  });

  const handleWaveformClick = useCallback(
    (event: AudioScrubEvent): void => {
      if (pointerSeekHandledRef.current) {
        // pointerdown already sought to this position; do not report the same seek twice.
        pointerSeekHandledRef.current = false;
      } else if (!seekFromPointer(event)) {
        seekTo(Math.min(safeDuration, Math.round(activeTime + safeDuration * 0.1)));
      }
      waveformDoubleTap.handleTap({
        clientX: event.clientX,
        clientY: 0,
        currentTarget: event.currentTarget,
      });
    },
    [seekFromPointer, safeDuration, activeTime, seekTo, waveformDoubleTap],
  );

  const handleWaveformPointerDown = useCallback(
    (event: AudioScrubEvent): void => {
      isScrubbingRef.current = true;
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      tactile.trigger("selection");
      pointerSeekHandledRef.current = seekFromPointer(event);
    },
    [seekFromPointer, tactile],
  );

  const handleWaveformPointerMove = useCallback(
    (event: AudioScrubEvent): void => {
      const ratio = resolvePointerRatio(event);
      if (ratio !== null) {
        const seconds = Math.round(ratio * safeDuration);
        // Keep the previous object for sub-second jitter so a pointer sweep does not re-render
        // the whole player on every event.
        setHoverPreview((prev) =>
          prev?.seconds === seconds && Math.abs(prev.ratio - ratio) < 0.005
            ? prev
            : { ratio, seconds },
        );
      }
      if (!isScrubbingRef.current) {
        return;
      }
      seekFromPointer(event);
    },
    [resolvePointerRatio, safeDuration, seekFromPointer],
  );

  const handleWaveformPointerLeave = useCallback((): void => {
    setHoverPreview(null);
  }, []);

  const handleWaveformPointerUp = useCallback((event: AudioScrubEvent): void => {
    isScrubbingRef.current = false;
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }, []);

  const commitVolume = useCallback(
    (nextRaw: number): void => {
      const clamped = Math.round(Math.max(0, Math.min(1, nextRaw)) * 100) / 100;
      setVolume(clamped);
      if (clamped > 0) {
        lastVolumeRef.current = clamped;
        if (muted) {
          setMuted(false);
        }
      } else if (!muted) {
        setMuted(true);
      }
    },
    [muted],
  );

  const updateVolumeFromPointer = useCallback(
    (event: AudioScrubEvent): void => {
      const ratio = resolvePointerRatio(event);
      if (ratio !== null) {
        commitVolume(ratio);
      }
    },
    [commitVolume, resolvePointerRatio],
  );

  const handleVolumePointerDown = useCallback(
    (event: AudioScrubEvent): void => {
      isDraggingVolumeRef.current = true;
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      updateVolumeFromPointer(event);
    },
    [updateVolumeFromPointer],
  );

  const handleVolumePointerMove = useCallback(
    (event: AudioScrubEvent): void => {
      if (!isDraggingVolumeRef.current) {
        return;
      }
      updateVolumeFromPointer(event);
    },
    [updateVolumeFromPointer],
  );

  const handleVolumePointerUp = useCallback((event: AudioScrubEvent): void => {
    isDraggingVolumeRef.current = false;
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
  }, []);

  const handleVolumeKeyDown = useCallback(
    (event: AudioKeyEvent): void => {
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
    tactile.trigger("selection");
    const nextMuted = !isMuted;
    setMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(lastVolumeRef.current > 0 ? lastVolumeRef.current : 1);
    }
  }, [isMuted, tactile, volume]);

  const handleRootKeyDown = useCallback(
    (event: AudioKeyEvent): void => {
      // A focused control that already consumed the key (buttons activate on Space) must not
      // also toggle playback, and browser/app chords such as Ctrl+M or Cmd+K are not ours.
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
      }
    },
    [toggleMute, togglePlay],
  );

  const toggleRemainingTime = useCallback((): void => {
    setShowRemaining((prev) => !prev);
  }, []);

  const handleWaveformMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0) {
      setMeasuredWaveWidth(Math.round(rect.width));
    }
  }, []);

  const handleSliderKeyDown = useCallback(
    (event: AudioKeyEvent): void => {
      const incrementKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const decrementKey = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === incrementKey) {
        event.preventDefault();
        event.stopPropagation();
        seekTo(activeTime + SEEK_STEP_SEC);
        return;
      }
      if (event.key === decrementKey) {
        event.preventDefault();
        event.stopPropagation();
        seekTo(activeTime - SEEK_STEP_SEC);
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
    [isRtl, activeTime, safeDuration, seekTo],
  );

  const defaultWaveWidth = variant === "compact" ? 160 : 240;
  const waveWidth = measuredWaveWidth ?? defaultWaveWidth;
  const waveHeight = variant === "compact" ? 28 : 40;

  const waveformPaths = useMemo(
    () =>
      buildWaveformPaths({
        bars: waveform,
        width: waveWidth,
        height: waveHeight,
        progressRatio,
        activeColor: schemeTokens.ramps.brand.step9,
        inactiveColor: schemeTokens.ramps.neutral.step6,
        playing,
        reducedMotion,
        mirrored: isRtl,
      }),
    [
      waveform,
      waveWidth,
      waveHeight,
      progressRatio,
      schemeTokens.ramps.brand.step9,
      schemeTokens.ramps.neutral.step6,
      playing,
      reducedMotion,
      isRtl,
    ],
  );

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: variant === "compact" ? "row" : "column",
      alignItems: variant === "compact" ? "center" : "stretch",
      gap: tokens.spacing["3"] ?? 12,
      padding: tokens.spacing["3"] ?? 12,
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [variant, tokens.spacing, style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? `Audio player: ${title}`}
      id={id}
      onKeyDown={handleRootKeyDown}
      ref={ref}
      role="region"
      tabIndex={0}
      testId={testId}
    >
      <AudioPrimitive
        currentTime={activeTime}
        muted={isMuted}
        onEnded={handleEnded}
        onTimeUpdate={(nextTime) => {
          const mediaTime = Math.round(nextTime);
          if (!Number.isNaN(mediaTime) && mediaTime >= 0) {
            setTimeSec(Math.min(safeDuration, mediaTime));
          }
        }}
        playbackRate={rate}
        playing={playing}
        preload="metadata"
        src={src}
        style={{ display: "none" }}
        testId={testId !== undefined ? `${testId}-audio` : undefined}
        volume={effectiveVolume}
      />
      <SurfaceFrame radius={tokens.radii.lg} style={containerStyle} tier="raised">
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["3"] ?? 12,
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10 }}>
            <MotionView
              opacity={playMotion.opacity}
              scale={playMotion.scale}
              style={{ display: "inline-flex", flexShrink: 0 }}
              tier="micro"
              translateY={playMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={playing ? `Pause ${title}` : `Play ${title}`}
                ariaPressed={playing}
                onHoverIn={() => {
                  setPlayHovered(true);
                }}
                onHoverOut={() => {
                  setPlayHovered(false);
                  setPlayPressed(false);
                }}
                onPress={togglePlay}
                onPressIn={() => {
                  setPlayPressed(true);
                }}
                onPressOut={() => {
                  setPlayPressed(false);
                }}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: tokens.radii.full,
                  borderWidth: 0,
                  backgroundColor: schemeTokens.ramps.brand.step9,
                  color: schemeTokens.ramps.brand.onSolid,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
                testId={testId !== undefined ? `${testId}-play-toggle` : undefined}
                type="button"
              >
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: playing ? undefined : "translateX(1px)",
                  }}
                >
                  <Icon
                    color={schemeTokens.ramps.brand.onSolid}
                    name={playing ? "pause-fill" : "play-fill"}
                    size={14}
                  />
                </Box>
              </PressablePrimitive>
            </MotionView>

            <Box style={{ display: "flex", flexDirection: "column" }}>
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.sm.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.foreground,
                }}
                testId={testId !== undefined ? `${testId}-title` : undefined}
              >
                {title}
              </TextPrimitive>
              {artist !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                  testId={testId !== undefined ? `${testId}-artist` : undefined}
                >
                  {artist}
                </TextPrimitive>
              ) : null}
            </Box>
          </Box>

          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <MotionView
              opacity={muteMotion.opacity}
              scale={muteMotion.scale}
              style={{ display: "inline-flex", flexShrink: 0 }}
              tier="micro"
              translateY={muteMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={isMuted ? "Unmute audio" : "Mute audio"}
                ariaPressed={isMuted}
                onHoverIn={() => {
                  setMuteHovered(true);
                }}
                onHoverOut={() => {
                  setMuteHovered(false);
                  setMutePressed(false);
                }}
                onPress={toggleMute}
                onPressIn={() => {
                  setMutePressed(true);
                }}
                onPressOut={() => {
                  setMutePressed(false);
                }}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: muteHovered ? schemeTokens.ramps.neutral.step4 : "transparent",
                  color: schemeTokens.foreground,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={testId !== undefined ? `${testId}-mute-toggle` : undefined}
                type="button"
              >
                <Icon
                  color={schemeTokens.foreground}
                  name={isMuted ? "volume-mute" : "volume-up"}
                  size={14}
                />
              </PressablePrimitive>
            </MotionView>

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
                position: "relative",
                width: 60,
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
                  position: "relative",
                  width: "100%",
                  height: 4,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.neutral.step5,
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
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  insetInlineStart: `${String(Math.round(effectiveVolume * 100))}%`,
                  top: "50%",
                  width: 10,
                  height: 10,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.brand.step9,
                  borderWidth: 1.5,
                  borderStyle: "solid",
                  borderColor: schemeTokens.canvas,
                  transform: isRtl ? "translate(50%, -50%)" : "translate(-50%, -50%)",
                  pointerEvents: "none",
                }}
              />
            </Box>

            <MotionView
              opacity={rateMotion.opacity}
              scale={rateMotion.scale}
              style={{ display: "inline-flex", flexShrink: 0 }}
              tier="micro"
              translateY={rateMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={`Playback rate ${String(rate)}x`}
                onHoverIn={() => {
                  setRateHovered(true);
                }}
                onHoverOut={() => {
                  setRateHovered(false);
                  setRatePressed(false);
                }}
                onPress={cycleRate}
                onPressIn={() => {
                  setRatePressed(true);
                }}
                onPressOut={() => {
                  setRatePressed(false);
                }}
                style={{
                  paddingInline: tokens.spacing["2"] ?? 8,
                  height: 28,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: rateHovered
                    ? schemeTokens.ramps.neutral.step4
                    : schemeTokens.ramps.neutral.step3,
                  color: schemeTokens.foreground,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={testId !== undefined ? `${testId}-rate` : undefined}
                type="button"
              >
                <Box
                  as="span"
                  key={String(rate)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    animation: reducedMotion
                      ? undefined
                      : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      fontVariantNumeric: "tabular-nums",
                      color: schemeTokens.foreground,
                    }}
                  >
                    {`${String(rate)}x`}
                  </TextPrimitive>
                </Box>
              </PressablePrimitive>
            </MotionView>
          </Box>
        </Box>

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["3"] ?? 12,
            flex: 1,
          }}
        >
          <MeasuredView
            onMeasure={handleWaveformMeasure}
            style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}
          >
            <Box
              ariaLabel="Audio waveform progress"
              ariaValueMax={safeDuration}
              ariaValueMin={0}
              ariaValueNow={Math.round(activeTime)}
              ariaValueText={formatAccessibleDuration(activeTime)}
              onBlur={() => {
                setWaveformFocused(false);
              }}
              onClick={handleWaveformClick}
              onFocus={() => {
                setWaveformFocused(shouldShowFocusRing());
              }}
              onKeyDown={handleSliderKeyDown}
              onPointerCancel={handleWaveformPointerUp}
              onPointerDown={handleWaveformPointerDown}
              onPointerLeave={handleWaveformPointerLeave}
              onPointerMove={handleWaveformPointerMove}
              onPointerUp={handleWaveformPointerUp}
              role="slider"
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
                width: "100%",
                touchAction: "none",
                borderRadius: tokens.radii.sm,
                outline: "none",
                boxShadow: waveformFocused ? focusRingShadow : undefined,
              }}
              tabIndex={0}
              testId={testId !== undefined ? `${testId}-waveform` : undefined}
            >
              <VectorCanvas
                ariaHidden
                height={waveHeight}
                paths={waveformPaths}
                testId={testId !== undefined ? `${testId}-waveform-svg` : undefined}
                width={waveWidth}
              />
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  insetInlineStart: `${String(Math.min(100, Math.max(0, progressRatio * 100)))}%`,
                  width: 1.5,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.brand.step10,
                  pointerEvents: "none",
                }}
              />
              {hoverPreview !== null ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    bottom: "100%",
                    insetInlineStart: `${String(Math.min(95, Math.max(5, hoverPreview.ratio * 100)))}%`,
                    transform: isRtl ? "translate(50%, -4px)" : "translate(-50%, -4px)",
                    paddingInline: tokens.spacing["1.5"] ?? 6,
                    paddingBlock: tokens.spacing["0.5"] ?? 2,
                    borderRadius: tokens.radii.sm,
                    backgroundColor: schemeTokens.ramps.neutral.step12,
                    pointerEvents: "none",
                    whiteSpace: "nowrap",
                    zIndex: 3,
                  }}
                  testId={testId !== undefined ? `${testId}-hover-time` : undefined}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: schemeTokens.ramps.neutral.step1,
                    }}
                  >
                    {formatMediaClock(hoverPreview.seconds)}
                  </TextPrimitive>
                </Box>
              ) : null}
            </Box>
          </MeasuredView>

          <PressablePrimitive
            ariaLabel={showRemaining ? "Show elapsed time" : "Show remaining time"}
            ariaPressed={showRemaining}
            onPress={toggleRemainingTime}
            style={{
              borderWidth: 0,
              backgroundColor: "transparent",
              padding: 0,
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
                color: schemeTokens.foregroundMuted,
                whiteSpace: "nowrap",
              }}
            >
              {showRemaining
                ? `-${formatMediaClock(Math.max(0, safeDuration - activeTime))} / ${formatMediaClock(safeDuration)}`
                : `${formatMediaClock(activeTime)} / ${formatMediaClock(safeDuration)}`}
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
