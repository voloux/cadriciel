import { useCallback, useEffect, useMemo } from "react";

import { DurationFormatter, useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VideoPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BoxStyleResolver } from "../../../shared/index.js";
import { videoPlayerDefaults } from "../constants/video_player_defaults.js";
import { VideoPlayerController } from "../controllers/video_player_controller.js";
import { VideoPlayerStyleResolver } from "../styles/video_player_style_resolver.js";
import { formatMediaProgress } from "../utils/format_media_progress.js";
import { VideoLayoutResolver } from "../utils/video_layout_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { VideoPlayerProps } from "../types/video_player_props.js";
import type { VideoPlayerState } from "../types/video_player_state.js";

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
  const isRtl = useVolouxContext().direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<VideoPlayerState, VideoPlayerController>(
    () =>
      new VideoPlayerController({
        src,
        durationSec,
        initialTimeSec,
        captionsEnabled: initialCaptions,
        playbackRate: initialRate,
        muted: initialMuted,
        reducedMotion,
        isRtl,
      }),
    (activeController) => {
      activeController.syncOptions({
        src,
        durationSec,
        initialTimeSec,
        captionsEnabled: initialCaptions,
        playbackRate: initialRate,
        muted: initialMuted,
        reducedMotion,
        isRtl,
      });
    },
  );

  const setRootRef = useCallback(
    (node: unknown): void => {
      controller.setRootNode(node);
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== undefined && ref !== null) {
        ref.current = node;
      }
    },
    [controller, ref],
  );

  const togglePlay = useCallback((): void => {
    controller.togglePlayWithCallback(onPlayChange, () => {
      tactile.trigger("impactLight");
    });
  }, [controller, onPlayChange, tactile]);

  const handlePlayChange = useCallback(
    (playing: boolean): void => {
      controller.handleMediaPlayChange(playing, onPlayChange);
    },
    [controller, onPlayChange],
  );

  useEffect(() => {
    controller.reportStart(onTimeChange);
  }, [controller, onTimeChange, src]);

  const skipBy = useCallback(
    (delta: number): void => {
      controller.skipBy(delta, onTimeChange, () => {
        tactile.trigger("selection");
      });
    },
    [controller, onTimeChange, tactile],
  );

  const viewportDoubleTap = useDoubleTap({
    onSingleTap: () => {
      togglePlay();
    },
    onDoubleTap: (zone) => {
      if (zone === "left") {
        const delta = isRtl ? videoPlayerDefaults.skipSeconds : -videoPlayerDefaults.skipSeconds;
        skipBy(delta);
        controller.triggerSeekFlash(delta < 0 ? "back" : "forward");
        return;
      }
      if (zone === "right") {
        const delta = isRtl ? -videoPlayerDefaults.skipSeconds : videoPlayerDefaults.skipSeconds;
        skipBy(delta);
        controller.triggerSeekFlash(delta < 0 ? "back" : "forward");
        return;
      }
      togglePlay();
    },
  });

  const viewportLongPress = useLongPress({
    onLongPress: () => {
      controller.suppressNextTap();
      controller.setIsSpeedBoost(true);
    },
  });

  const timeScrubDrag = useScrubDrag({
    value: state.currentTime,
    min: 0,
    max: state.duration,
    step: 1,
    onValueChange: (nextSec) => {
      controller.seekTo(nextSec, onTimeChange);
    },
  });

  const handleMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.setWidth(rect.width);
    },
    [controller],
  );

  // The slider goes away on a player that gets narrower, and does not report that it lost the focus.
  const setVolumeRef = useCallback(
    (node: unknown): void => {
      if (node === null) {
        controller.setVolumeFocused(false);
      }
    },
    [controller],
  );

  const handleCaptionChange = useCallback(
    (text: string): void => {
      controller.setCaptionCue(text);
    },
    [controller],
  );

  // Captions from a file say what is heard, so a screen reader does not read them out as well.
  const isCaptionFromFile = captionText === undefined && captionsSrc !== undefined;
  const caption = isCaptionFromFile ? state.captionCue : (captionText ?? "Captions enabled");
  const isCaptionShown = state.captionsOn && caption !== "";
  const layout = useMemo(
    () => VideoLayoutResolver.resolve({ tokens, width: state.width, durationSec: state.duration }),
    [tokens, state.width, state.duration],
  );
  // A small picture has no room for the title and several lines of captions.
  const isTitleHidden =
    layout.size === "small" && state.captionsOn && (state.playing || isCaptionShown);

  const box = useMemo(() => BoxStyleResolver.split(style), [style]);
  const styles = useMemo(
    () =>
      VideoPlayerStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        layout,
        style: { ...box.fill, ...box.surface },
      }),
    [tokens, config, scheme, state, layout, box],
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? (title !== undefined ? `Video player: ${title}` : "Video player")}
      id={id}
      onKeyDown={(event) => {
        controller.handleRootKeyDown(event, {
          onPlayChange,
          onMuteChange,
          onTimeChange,
          onPlayTactile: () => {
            tactile.trigger("impactLight");
          },
          onSkipTactile: () => {
            tactile.trigger("selection");
          },
        });
      }}
      onPointerEnter={() => {
        controller.setHudHovered(true);
      }}
      onPointerLeave={() => {
        controller.setHudHovered(false);
      }}
      ref={setRootRef}
      role="region"
      style={{
        borderRadius: box.surface.borderRadius ?? tokens.radii.lg,
        // In fullscreen, the player covers the screen instead of its place on the page.
        ...(state.isFullscreen ? undefined : box.outer),
      }}
      tabIndex={0}
      testId={testId}
    >
      <SurfaceFrame radius={tokens.radii.lg} style={styles.rootStyle} tier="raised">
        <MeasuredView
          onMeasure={handleMeasure}
          style={styles.viewportStyle}
          testId={testId !== undefined ? `${testId}-viewport` : undefined}
        >
          <VideoPrimitive
            captionsEnabled={state.captionsOn}
            captionsLabel={captionsLabel}
            captionsLang={captionsLang}
            captionsSrc={captionsSrc}
            currentTime={state.currentTime}
            muted={state.isMuted}
            onCaptionChange={handleCaptionChange}
            onDurationChange={
              durationSec === undefined
                ? (nextDuration) => {
                    controller.handleMediaDurationChange(nextDuration);
                  }
                : undefined
            }
            onEnded={() => {
              handlePlayChange(false);
            }}
            onPlayChange={handlePlayChange}
            onTimeUpdate={(nextTime) => {
              controller.handleMediaTimeUpdate(nextTime, onTimeChange);
            }}
            playbackRate={state.isSpeedBoost ? 2 : state.playbackRate}
            playing={state.playing}
            playsInline
            poster={poster}
            src={src}
            style={styles.videoStyle}
            testId={testId !== undefined ? `${testId}-video` : undefined}
            volume={state.effectiveVolume}
          />

          <Box
            ariaHidden
            onClick={(event) => {
              if (controller.consumeSuppressNextTap()) {
                return;
              }
              viewportDoubleTap.handleTap(event);
            }}
            onPointerCancel={(event) => {
              viewportLongPress.handlers.onPointerCancel(event);
              controller.setIsSpeedBoost(false);
            }}
            onPointerDown={(event) => {
              controller.beginTap(event);
              viewportLongPress.handlers.onPointerDown(event);
            }}
            onPointerLeave={() => {
              viewportLongPress.handlers.onPointerLeave();
              controller.setIsSpeedBoost(false);
            }}
            onPointerMove={viewportLongPress.handlers.onPointerMove}
            onPointerUp={(event) => {
              viewportLongPress.handlers.onPointerUp(event);
              controller.setIsSpeedBoost(false);
            }}
            style={styles.gestureLayerStyle}
            testId={testId !== undefined ? `${testId}-gesture-layer` : undefined}
          />

          {state.seekFlash !== null ? (
            <Box
              ariaLive="polite"
              role="status"
              style={styles.seekBadgeStyle}
              testId={testId !== undefined ? `${testId}-seek-badge` : undefined}
            >
              <TextPrimitive as="span" dir="ltr" style={styles.seekBadgeTextStyle}>
                {state.seekFlash === "back"
                  ? `-${String(videoPlayerDefaults.skipSeconds)}s`
                  : `+${String(videoPlayerDefaults.skipSeconds)}s`}
              </TextPrimitive>
            </Box>
          ) : null}

          {state.isSpeedBoost ? (
            <Box
              ariaLive="polite"
              role="status"
              style={styles.speedBoostStyle}
              testId={testId !== undefined ? `${testId}-speed-boost` : undefined}
            >
              <TextPrimitive as="span" style={styles.speedBoostTextStyle}>
                2x
              </TextPrimitive>
            </Box>
          ) : null}

          {title !== undefined && !isTitleHidden ? (
            <Box
              style={styles.titleOverlayStyle}
              testId={testId !== undefined ? `${testId}-title` : undefined}
            >
              <TextPrimitive as="span" style={styles.titleTextStyle}>
                {title}
              </TextPrimitive>
            </Box>
          ) : null}

          <Box style={styles.controlsLayerStyle}>
            {isCaptionShown ? (
              <Box style={styles.captionsAnchorStyle}>
                <Box
                  ariaLive={isCaptionFromFile ? undefined : "polite"}
                  role={isCaptionFromFile ? undefined : "status"}
                  style={styles.captionsOverlayStyle}
                  testId={testId !== undefined ? `${testId}-captions` : undefined}
                >
                  <TextPrimitive as="span" dir="auto" style={styles.captionsTextStyle}>
                    {caption}
                  </TextPrimitive>
                </Box>
              </Box>
            ) : null}

            <Box style={styles.controlsBarStyle}>
              <Box
                ariaLabel="Seek timeline"
                ariaValueMax={state.duration}
                ariaValueMin={0}
                ariaValueNow={state.currentTime}
                ariaValueText={DurationFormatter.formatAccessibleDuration(state.currentTime)}
                onBlur={() => {
                  controller.setScrubFocused(false);
                }}
                onClick={(event) => {
                  controller.handleScrubClick(event, onTimeChange);
                }}
                onFocus={() => {
                  controller.setScrubFocused(shouldShowFocusRing());
                }}
                onKeyDown={(event) => {
                  // A key shows the ring of a slider that a press has focused.
                  if (shouldShowFocusRing()) {
                    controller.setScrubFocused(true);
                  }
                  controller.handleScrubKeyDown(event, onTimeChange, () => {
                    tactile.trigger("selection");
                  });
                }}
                onPointerCancel={(event) => {
                  controller.handleScrubPointerUp(event);
                }}
                onPointerDown={(event) => {
                  controller.handleScrubPointerDown(event, onTimeChange, () => {
                    tactile.trigger("selection");
                  });
                }}
                onPointerEnter={() => {
                  controller.setSeekHovered(true);
                }}
                onPointerLeave={() => {
                  controller.setSeekHovered(false);
                }}
                onPointerMove={(event) => {
                  controller.handleScrubPointerMove(event, onTimeChange);
                }}
                onPointerUp={(event) => {
                  controller.handleScrubPointerUp(event);
                }}
                role="slider"
                style={styles.scrubSliderStyle}
                tabIndex={0}
                testId={testId !== undefined ? `${testId}-scrub` : undefined}
              >
                <Box style={styles.scrubTrackStyle}>
                  <Box style={styles.scrubFillStyle} />
                </Box>
                <Box ariaHidden style={styles.scrubThumbStyle} />
              </Box>

              <Box style={styles.controlsRowStyle}>
                <Box style={styles.controlGroupStyle}>
                  <PressablePrimitive
                    ariaLabel={state.playing ? "Pause video" : "Play video"}
                    ariaPressed={state.playing}
                    onPress={togglePlay}
                    onPressIn={() => {
                      controller.setPlayPressed(true);
                    }}
                    onPressOut={() => {
                      controller.setPlayPressed(false);
                    }}
                    style={styles.playBtnStyle}
                    testId={testId !== undefined ? `${testId}-play-toggle` : undefined}
                    type="button"
                  >
                    <Box
                      ariaHidden
                      as="span"
                      key={state.playing ? "pause" : "play"}
                      style={styles.playIconWrapStyle}
                    >
                      <Icon
                        color={styles.onMediaText}
                        name={state.playing ? "pause-fill" : "play-fill"}
                        size="sm"
                      />
                    </Box>
                  </PressablePrimitive>

                  {layout.hasSkipAndVolume ? (
                    <>
                      <PressablePrimitive
                        ariaLabel="Skip back 10 seconds"
                        onPress={() => {
                          skipBy(-videoPlayerDefaults.skipSeconds);
                        }}
                        style={styles.iconBtnStyle}
                        testId={testId !== undefined ? `${testId}-skip-back` : undefined}
                        type="button"
                      >
                        <Icon
                          color={styles.onMediaText}
                          mirrorInRtl
                          name="skip-backward"
                          size="sm"
                        />
                      </PressablePrimitive>

                      <PressablePrimitive
                        ariaLabel="Skip forward 10 seconds"
                        onPress={() => {
                          skipBy(videoPlayerDefaults.skipSeconds);
                        }}
                        style={styles.iconBtnStyle}
                        testId={testId !== undefined ? `${testId}-skip-forward` : undefined}
                        type="button"
                      >
                        <Icon
                          color={styles.onMediaText}
                          mirrorInRtl
                          name="skip-forward"
                          size="sm"
                        />
                      </PressablePrimitive>
                    </>
                  ) : null}

                  <Box
                    onPointerCancel={timeScrubDrag.handlers.onPointerCancel}
                    onPointerDown={timeScrubDrag.handlers.onPointerDown}
                    onPointerMove={timeScrubDrag.handlers.onPointerMove}
                    onPointerUp={timeScrubDrag.handlers.onPointerUp}
                    style={{ display: "inline-flex", alignItems: "center" }}
                  >
                    <PressablePrimitive
                      ariaLabel={state.showRemaining ? "Show elapsed time" : "Show remaining time"}
                      ariaPressed={state.showRemaining}
                      expandHitTarget
                      onPress={() => {
                        controller.toggleRemainingTime();
                      }}
                      style={styles.timeBtnStyle}
                      testId={testId !== undefined ? `${testId}-time` : undefined}
                      type="button"
                    >
                      <TextPrimitive as="span" style={styles.timeTextStyle}>
                        {formatMediaProgress({
                          currentTime: state.currentTime,
                          duration: state.duration,
                          hasDuration: layout.hasDuration,
                          isRemaining: state.showRemaining,
                          isRtl,
                        })}
                      </TextPrimitive>
                    </PressablePrimitive>
                  </Box>
                </Box>

                <Box style={styles.controlGroupStyle}>
                  <PressablePrimitive
                    ariaLabel={state.isMuted ? "Unmute video" : "Mute video"}
                    ariaPressed={state.isMuted}
                    onPress={() => {
                      controller.toggleMuteWithCallback(onMuteChange);
                    }}
                    style={styles.iconBtnStyle}
                    testId={testId !== undefined ? `${testId}-mute-toggle` : undefined}
                    type="button"
                  >
                    <Icon
                      color={styles.onMediaText}
                      mirrorInRtl
                      name={state.isMuted ? "volume-mute" : "volume-up"}
                      size="sm"
                    />
                  </PressablePrimitive>

                  {layout.hasSkipAndVolume ? (
                    <Box
                      ariaLabel="Volume"
                      ariaValueMax={1}
                      ariaValueMin={0}
                      ariaValueNow={state.effectiveVolume}
                      ariaValueText={`${String(Math.round(state.effectiveVolume * 100))}%`}
                      onBlur={() => {
                        controller.setVolumeFocused(false);
                      }}
                      onClick={(event) => {
                        controller.updateVolumeFromPointer(event, onMuteChange);
                      }}
                      onFocus={() => {
                        controller.setVolumeFocused(shouldShowFocusRing());
                      }}
                      onKeyDown={(event) => {
                        // A key shows the ring of a slider that a press has focused.
                        if (shouldShowFocusRing()) {
                          controller.setVolumeFocused(true);
                        }
                        controller.handleVolumeKeyDown(event, onMuteChange);
                      }}
                      onPointerCancel={(event) => {
                        controller.handleVolumePointerUp(event);
                      }}
                      onPointerDown={(event) => {
                        controller.handleVolumePointerDown(event, onMuteChange);
                      }}
                      onPointerMove={(event) => {
                        controller.handleVolumePointerMove(event, onMuteChange);
                      }}
                      onPointerUp={(event) => {
                        controller.handleVolumePointerUp(event);
                      }}
                      ref={setVolumeRef}
                      role="slider"
                      style={styles.volumeSliderStyle}
                      tabIndex={0}
                      testId={testId !== undefined ? `${testId}-volume` : undefined}
                    >
                      <Box style={styles.volumeTrackStyle}>
                        <Box style={styles.volumeFillStyle} />
                      </Box>
                    </Box>
                  ) : null}

                  <PressablePrimitive
                    ariaLabel={state.captionsOn ? "Disable captions" : "Enable captions"}
                    ariaPressed={state.captionsOn}
                    onPress={() => {
                      controller.toggleCaptions(onCaptionsChange);
                    }}
                    style={styles.captionsBtnStyle}
                    testId={testId !== undefined ? `${testId}-captions-toggle` : undefined}
                    type="button"
                  >
                    <TextPrimitive as="span" style={styles.captionsBtnTextStyle}>
                      CC
                    </TextPrimitive>
                  </PressablePrimitive>

                  {layout.hasRate ? (
                    <PressablePrimitive
                      ariaLabel={`Playback speed ${String(state.playbackRate)}x`}
                      onPress={() => {
                        controller.cycleRate(onPlaybackRateChange);
                      }}
                      style={styles.iconBtnStyle}
                      testId={testId !== undefined ? `${testId}-rate-toggle` : undefined}
                      type="button"
                    >
                      <TextPrimitive as="span" style={styles.rateTextStyle}>
                        {`${String(state.playbackRate)}x`}
                      </TextPrimitive>
                    </PressablePrimitive>
                  ) : null}

                  <PressablePrimitive
                    ariaLabel={state.isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                    ariaPressed={state.isFullscreen}
                    onPress={() => {
                      controller.toggleFullscreen();
                    }}
                    style={styles.iconBtnStyle}
                    testId={testId !== undefined ? `${testId}-fullscreen-toggle` : undefined}
                    type="button"
                  >
                    <Icon
                      color={styles.onMediaText}
                      name={state.isFullscreen ? "fullscreen-exit" : "arrows-fullscreen"}
                      size="sm"
                    />
                  </PressablePrimitive>
                </Box>
              </Box>
            </Box>
          </Box>
        </MeasuredView>
      </SurfaceFrame>
    </Box>
  );
}
