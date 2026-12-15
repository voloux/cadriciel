import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { formatAccessibleDuration } from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  VideoPrimitive,
} from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/tokens";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatMediaClock } from "../utils/format-media-clock.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { VideoPlayerProps } from "../types/video-player-props.js";

interface VideoKeyEvent {
  readonly key: string;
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
    durationSec = 120,
    initialTimeSec = 0,
    captionsEnabled: initialCaptions = false,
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
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const safeDuration = Math.max(1, durationSec);
  const rootNodeRef = useRef<unknown>(null);
  const isScrubbingRef = useRef<boolean>(false);
  const isDraggingVolumeRef = useRef<boolean>(false);
  const lastVolumeRef = useRef<number>(1);

  const [playing, setPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(
    Math.min(safeDuration, Math.max(0, initialTimeSec)),
  );
  const [muted, setMuted] = useState<boolean>(initialMuted);
  const [volume, setVolume] = useState<number>(initialMuted ? 0 : 1);
  const [captionsOn, setCaptionsOn] = useState<boolean>(initialCaptions);
  const [rate, setRate] = useState<number>(initialRate);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showRemaining, setShowRemaining] = useState<boolean>(false);
  const [hudHovered, setHudHovered] = useState<boolean>(false);
  const [seekHovered, setSeekHovered] = useState<boolean>(false);
  const [playPressed, setPlayPressed] = useState<boolean>(false);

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
    setPlaying((prev) => {
      const next = !prev;
      if (onPlayChange !== undefined) {
        onPlayChange(next);
      }
      return next;
    });
  }, [onPlayChange]);

  const seekTo = useCallback(
    (nextSeconds: number): void => {
      const clamped = Math.min(safeDuration, Math.max(0, Math.round(nextSeconds)));
      setCurrentTime(clamped);
      if (onTimeChange !== undefined) {
        onTimeChange(clamped);
      }
    },
    [safeDuration, onTimeChange],
  );

  const skipBy = useCallback(
    (delta: number): void => {
      setCurrentTime((prev) => {
        const clamped = Math.min(safeDuration, Math.max(0, Math.round(prev + delta)));
        if (onTimeChange !== undefined) {
          onTimeChange(clamped);
        }
        return clamped;
      });
    },
    [safeDuration, onTimeChange],
  );

  const seekFromPointer = useCallback(
    (event: ScrubPointerEvent): boolean => {
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect !== undefined && rect.width > 0) {
        const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        seekTo(ratio * safeDuration);
        return true;
      }
      return false;
    },
    [safeDuration, seekTo],
  );

  const handleScrubClick = useCallback(
    (event: ScrubPointerEvent): void => {
      if (!seekFromPointer(event)) {
        seekTo(Math.min(safeDuration, currentTime + SKIP_SECONDS));
      }
    },
    [seekFromPointer, safeDuration, currentTime, seekTo],
  );

  const handleScrubPointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      isScrubbingRef.current = true;
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      seekFromPointer(event);
    },
    [seekFromPointer],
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
    if (event.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
    }
  }, []);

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
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect !== undefined && rect.width > 0) {
        const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        commitVolume(ratio);
      }
    },
    [commitVolume],
  );

  const handleVolumePointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      isDraggingVolumeRef.current = true;
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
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
    if (event.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
    }
  }, []);

  const handleVolumeKeyDown = useCallback(
    (event: VideoKeyEvent): void => {
      if (event.key === "ArrowUp" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        commitVolume(effectiveVolume + VOLUME_STEP);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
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
    [effectiveVolume, commitVolume],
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
    if (doc.fullscreenElement !== null) {
      if (typeof doc.exitFullscreen === "function") {
        void runFullscreenOp(async () => {
          await doc.exitFullscreen();
        });
      }
      setIsFullscreen(false);
      return;
    }
    const el = rootNodeRef.current;
    if (hasRequestFullscreen(el)) {
      void runFullscreenOp(async () => {
        await el.requestFullscreen();
      });
      setIsFullscreen(true);
    }
  }, []);

  useEffect(() => {
    const doc = getHostDocument();
    if (doc === undefined || doc === null) {
      return undefined;
    }
    const onFullscreenChange = (): void => {
      setIsFullscreen(doc.fullscreenElement !== null);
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
    setCaptionsOn((prev) => {
      const next = !prev;
      if (onCaptionsChange !== undefined) {
        onCaptionsChange(next);
      }
      return next;
    });
  }, [onCaptionsChange]);

  const cycleRate = useCallback((): void => {
    setRate((prev) => {
      const idx = VIDEO_RATES.indexOf(prev);
      const next = VIDEO_RATES[(idx + 1) % VIDEO_RATES.length] ?? 1;
      if (onPlaybackRateChange !== undefined) {
        onPlaybackRateChange(next);
      }
      return next;
    });
  }, [onPlaybackRateChange]);

  const handleKeyDown = useCallback(
    (event: VideoKeyEvent): void => {
      if (event.key === " " || event.key === "Spacebar") {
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
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        skipBy(-SKIP_SECONDS);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        skipBy(SKIP_SECONDS);
      }
    },
    [togglePlay, toggleMute, toggleFullscreen, skipBy],
  );

  const progressPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const onMediaText = schemeTokens.ramps.brand.onSolid;
  const mediaSurfaceBg =
    scheme === "dark" ? schemeTokens.canvas : schemeTokens.ramps.neutral.step12;
  const mediaControlBg = schemeTokens.scrim;

  const mediaOverlayColors = useMemo(() => {
    const oklch = parseColorToOklch(onMediaText);
    return {
      buttonBg: formatColorWithAlpha(oklch, 0.14),
      trackBg: formatColorWithAlpha(oklch, 0.22),
      timeText: formatColorWithAlpha(oklch, 0.88),
    };
  }, [onMediaText]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      borderRadius: tokens.radii.lg,
      backgroundColor: mediaSurfaceBg,
      color: onMediaText,
      width: "100%",
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.radii.lg, mediaSurfaceBg, onMediaText, style]);

  const iconBtnStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 32,
    height: 32,
    paddingInline: 8,
    borderRadius: tokens.radii.sm,
    borderWidth: 0,
    backgroundColor: mediaOverlayColors.buttonBg,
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
      style={rootStyle}
      tabIndex={0}
      testId={testId}
    >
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
          currentTime={currentTime}
          muted={isMuted}
          onTimeUpdate={(nextTime) => {
            const mediaTime = Math.round(nextTime);
            if (!Number.isNaN(mediaTime) && mediaTime >= 0) {
              setCurrentTime(Math.min(safeDuration, mediaTime));
            }
          }}
          playbackRate={rate}
          playing={playing}
          playsInline
          poster={poster}
          src={src}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          testId={testId !== undefined ? `${testId}-video` : undefined}
          volume={effectiveVolume}
        />

        {title !== undefined ? (
          <Box
            style={{
              position: "absolute",
              top: tokens.spacing["3"] ?? 12,
              left: tokens.spacing["3"] ?? 12,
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
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: onMediaText,
              }}
            >
              {title}
            </TextPrimitive>
          </Box>
        ) : null}

        {captionsOn ? (
          <Box
            ariaLive="polite"
            role="status"
            style={{
              position: "absolute",
              bottom: tokens.spacing["3"] ?? 12,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              backgroundColor: mediaControlBg,
              opacity: playing && !hudHovered ? 0.72 : 1,
              transition: reducedMotion
                ? undefined
                : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
            }}
            testId={testId !== undefined ? `${testId}-captions` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.xs.fontSize,
                color: onMediaText,
              }}
            >
              Captions enabled
            </TextPrimitive>
          </Box>
        ) : null}
      </Box>

      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          padding: tokens.spacing["3"] ?? 12,
          backgroundColor: mediaSurfaceBg,
        }}
      >
        <Box
          ariaLabel="Seek timeline"
          ariaValueMax={safeDuration}
          ariaValueMin={0}
          ariaValueNow={currentTime}
          ariaValueText={formatAccessibleDuration(currentTime)}
          onClick={handleScrubClick}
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
            height: seekHovered ? 8 : 4,
            borderRadius: tokens.radii.full,
            backgroundColor: mediaOverlayColors.trackBg,
            overflow: "hidden",
            cursor: "pointer",
            touchAction: "none",
            transition: reducedMotion
              ? undefined
              : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tabIndex={0}
          testId={testId !== undefined ? `${testId}-scrub` : undefined}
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
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            flexWrap: "wrap",
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}>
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
                transform: playPressed && !reducedMotion ? "scale(0.92)" : undefined,
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-play-toggle` : undefined}
              type="button"
            >
              <Box
                ariaHidden
                key={playing ? "pause" : "play"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation: reducedMotion
                    ? undefined
                    : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              >
                <StructuralIcon color={onMediaText} name={playing ? "pause" : "play"} size={14} />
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
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  color: onMediaText,
                }}
              >
                -10s
              </TextPrimitive>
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
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  color: onMediaText,
                }}
              >
                +10s
              </TextPrimitive>
            </PressablePrimitive>

            <PressablePrimitive
              ariaLabel={showRemaining ? "Show elapsed time" : "Show remaining time"}
              ariaPressed={showRemaining}
              onPress={toggleRemainingTime}
              style={{
                borderWidth: 0,
                backgroundColor: "transparent",
                padding: 0,
                marginLeft: 4,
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
                  color: mediaOverlayColors.timeText,
                }}
              >
                {showRemaining
                  ? `-${formatMediaClock(Math.max(0, safeDuration - currentTime))} / ${formatMediaClock(safeDuration)}`
                  : `${formatMediaClock(currentTime)} / ${formatMediaClock(safeDuration)}`}
              </TextPrimitive>
            </PressablePrimitive>
          </Box>

          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}>
            <PressablePrimitive
              ariaLabel={isMuted ? "Unmute video" : "Mute video"}
              ariaPressed={isMuted}
              onPress={toggleMute}
              style={iconBtnStyle}
              testId={testId !== undefined ? `${testId}-mute-toggle` : undefined}
              type="button"
            >
              <StructuralIcon
                color={onMediaText}
                name={isMuted ? "volume-off" : "volume"}
                size={14}
              />
            </PressablePrimitive>

            <Box
              ariaLabel="Volume"
              ariaValueMax={1}
              ariaValueMin={0}
              ariaValueNow={effectiveVolume}
              ariaValueText={`${String(Math.round(effectiveVolume * 100))}%`}
              onClick={updateVolumeFromPointer}
              onKeyDown={handleVolumeKeyDown}
              onPointerCancel={handleVolumePointerUp}
              onPointerDown={handleVolumePointerDown}
              onPointerMove={handleVolumePointerMove}
              onPointerUp={handleVolumePointerUp}
              role="slider"
              style={{
                position: "relative",
                width: 64,
                height: 6,
                borderRadius: tokens.radii.full,
                backgroundColor: mediaOverlayColors.trackBg,
                overflow: "hidden",
                cursor: "pointer",
                touchAction: "none",
              }}
              tabIndex={0}
              testId={testId !== undefined ? `${testId}-volume` : undefined}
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

            <PressablePrimitive
              ariaLabel={captionsOn ? "Disable captions" : "Enable captions"}
              ariaPressed={captionsOn}
              onPress={toggleCaptions}
              style={{
                ...iconBtnStyle,
                backgroundColor: captionsOn
                  ? schemeTokens.ramps.brand.step9
                  : mediaOverlayColors.buttonBg,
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
              <StructuralIcon
                color={onMediaText}
                name={isFullscreen ? "minimize" : "maximize"}
                size={14}
              />
            </PressablePrimitive>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
