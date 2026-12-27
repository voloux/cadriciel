import { useCallback, useMemo } from "react";

import { DurationFormatter, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  AudioPrimitive,
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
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
import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BoxStyleResolver, MinimumWidth } from "../../../shared/index.js";
import { formatMediaClock, formatMediaProgress } from "../../video-player/index.js";
import { audioPlayerDefaults } from "../constants/audio_player_defaults.js";
import { AudioPlayerController } from "../controllers/audio_player_controller.js";
import { AudioPlayerStyleResolver } from "../styles/audio_player_style_resolver.js";
import { buildWaveformPaths } from "../utils/build_waveform_paths.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { AudioPlayerProps } from "../types/audio_player_props.js";
import type { AudioPlayerState } from "../types/audio_player_state.js";

export function AudioPlayer(props: AudioPlayerProps): ReactElement {
  const {
    src,
    title,
    artist,
    durationSec,
    currentTimeSec: controlledTime,
    waveform = audioPlayerDefaults.waveform,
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
  const isRtl = useVolouxContext().direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<AudioPlayerState, AudioPlayerController>(
    () =>
      new AudioPlayerController({
        src,
        durationSec,
        currentTimeSec: controlledTime,
        variant,
        playbackRate: initialRate,
        reducedMotion,
        isRtl,
      }),
    (activeController) => {
      activeController.syncOptions({
        src,
        durationSec,
        currentTimeSec: controlledTime,
        variant,
        playbackRate: initialRate,
        reducedMotion,
        isRtl,
      });
    },
  );

  const playMotion = usePressMotion({
    pressed: state.playPressed,
    hovered: state.playHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: state.reducedMotion,
  });

  const muteMotion = usePressMotion({
    pressed: state.mutePressed,
    hovered: state.muteHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: state.reducedMotion,
  });

  const rateMotion = usePressMotion({
    pressed: state.ratePressed,
    hovered: state.rateHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: state.reducedMotion,
  });

  const waveformDoubleTap = useDoubleTap({
    onDoubleTap: (zone) => {
      if (zone === "left") {
        tactile.trigger("selection");
        controller.seekTo(
          state.currentTime +
            (isRtl ? audioPlayerDefaults.doubleTapSkipSec : -audioPlayerDefaults.doubleTapSkipSec),
          onSeek,
        );
        return;
      }
      if (zone === "right") {
        tactile.trigger("selection");
        controller.seekTo(
          state.currentTime +
            (isRtl ? -audioPlayerDefaults.doubleTapSkipSec : audioPlayerDefaults.doubleTapSkipSec),
          onSeek,
        );
      }
    },
  });

  const timeScrubDrag = useScrubDrag({
    value: state.currentTime,
    min: 0,
    max: state.duration,
    step: 1,
    onValueChange: (nextSec) => {
      controller.seekTo(nextSec, onSeek);
    },
  });

  const handleWaveformMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.setMeasuredWaveWidth(rect.width);
    },
    [controller],
  );

  const box = useMemo(() => BoxStyleResolver.split(style), [style]);
  const styles = useMemo(
    () => AudioPlayerStyleResolver.resolve({ tokens, config, scheme, state, style: box.surface }),
    [tokens, config, scheme, state, box],
  );

  const waveformPaths = useMemo(
    () =>
      buildWaveformPaths({
        bars: waveform,
        width: state.waveWidth,
        height: state.waveHeight,
        progressRatio: state.progressRatio,
        activeColor: styles.activeWaveColor,
        inactiveColor: styles.inactiveWaveColor,
        playing: state.playing,
        reducedMotion: state.reducedMotion,
        mirrored: state.isRtl,
      }),
    [
      waveform,
      state.waveWidth,
      state.waveHeight,
      state.progressRatio,
      styles.activeWaveColor,
      styles.inactiveWaveColor,
      state.playing,
      state.reducedMotion,
      state.isRtl,
    ],
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? `Audio player: ${title}`}
      id={id}
      onKeyDown={(event) => {
        controller.handleRootKeyDown(event, {
          onPlayChange,
          onPlayTactile: () => {
            tactile.trigger("impactLight");
          },
          onMuteTactile: () => {
            tactile.trigger("selection");
          },
        });
      }}
      ref={ref}
      role="region"
      style={{ borderRadius: box.surface.borderRadius ?? tokens.radii.lg, ...box.outer }}
      tabIndex={0}
      testId={testId}
    >
      <AudioPrimitive
        currentTime={state.currentTime}
        muted={state.isMuted}
        onEnded={() => {
          controller.handleMediaPlayChange(false, onPlayChange);
        }}
        onPlayChange={(playing) => {
          controller.handleMediaPlayChange(playing, onPlayChange);
        }}
        onTimeUpdate={(nextTime) => {
          controller.handleMediaTimeUpdate(nextTime);
        }}
        playbackRate={state.playbackRate}
        playing={state.playing}
        preload="metadata"
        src={src}
        style={{ display: "none" }}
        testId={testId !== undefined ? `${testId}-audio` : undefined}
        volume={state.effectiveVolume}
      />
      <SurfaceFrame radius={tokens.radii.lg} style={styles.containerStyle} tier="raised">
        <Box style={styles.topRowStyle}>
          <Box style={styles.leftGroupStyle}>
            <MotionView
              opacity={playMotion.opacity}
              scale={playMotion.scale}
              style={styles.motionWrapStyle}
              tier="micro"
              translateY={playMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={state.playing ? `Pause ${title}` : `Play ${title}`}
                ariaPressed={state.playing}
                onHoverIn={() => {
                  controller.setPlayHovered(true);
                }}
                onHoverOut={() => {
                  controller.setPlayHovered(false);
                  controller.setPlayPressed(false);
                }}
                onPress={() => {
                  controller.togglePlayWithCallback(onPlayChange, () => {
                    tactile.trigger("impactLight");
                  });
                }}
                onPressIn={() => {
                  controller.setPlayPressed(true);
                }}
                onPressOut={() => {
                  controller.setPlayPressed(false);
                }}
                style={styles.playButtonStyle}
                testId={testId !== undefined ? `${testId}-play-toggle` : undefined}
                type="button"
              >
                <Box ariaHidden as="span" style={styles.playIconWrapStyle}>
                  <Icon
                    color={styles.playIconColor}
                    name={state.playing ? "pause-fill" : "play-fill"}
                    size="sm"
                  />
                </Box>
              </PressablePrimitive>
            </MotionView>

            <Box style={styles.metaColumnStyle}>
              <TextPrimitive
                as="span"
                numberOfLines={2}
                style={styles.titleStyle}
                testId={testId !== undefined ? `${testId}-title` : undefined}
              >
                {title}
              </TextPrimitive>
              {artist !== undefined ? (
                <TextPrimitive
                  as="span"
                  numberOfLines={1}
                  style={styles.artistStyle}
                  testId={testId !== undefined ? `${testId}-artist` : undefined}
                >
                  {artist}
                </TextPrimitive>
              ) : null}
            </Box>
          </Box>

          <Box style={styles.rightGroupStyle}>
            <MotionView
              opacity={muteMotion.opacity}
              scale={muteMotion.scale}
              style={styles.motionWrapStyle}
              tier="micro"
              translateY={muteMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={state.isMuted ? "Unmute audio" : "Mute audio"}
                ariaPressed={state.isMuted}
                onHoverIn={() => {
                  controller.setMuteHovered(true);
                }}
                onHoverOut={() => {
                  controller.setMuteHovered(false);
                  controller.setMutePressed(false);
                }}
                onPress={() => {
                  controller.toggleMuteWithTactile(() => {
                    tactile.trigger("selection");
                  });
                }}
                onPressIn={() => {
                  controller.setMutePressed(true);
                }}
                onPressOut={() => {
                  controller.setMutePressed(false);
                }}
                style={styles.muteButtonStyle}
                testId={testId !== undefined ? `${testId}-mute-toggle` : undefined}
                type="button"
              >
                <Icon
                  color={styles.muteIconColor}
                  mirrorInRtl
                  name={state.isMuted ? "volume-mute" : "volume-up"}
                  size="sm"
                />
              </PressablePrimitive>
            </MotionView>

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
                controller.updateVolumeFromPointer(event);
              }}
              onFocus={() => {
                controller.setVolumeFocused(shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                // A key shows the ring of a slider that a press has focused.
                if (shouldShowFocusRing()) {
                  controller.setVolumeFocused(true);
                }
                controller.handleVolumeKeyDown(event);
              }}
              onPointerCancel={(event) => {
                controller.handleVolumePointerUp(event);
              }}
              onPointerDown={(event) => {
                controller.handleVolumePointerDown(event);
              }}
              onPointerMove={(event) => {
                controller.handleVolumePointerMove(event);
              }}
              onPointerUp={(event) => {
                controller.handleVolumePointerUp(event);
              }}
              role="slider"
              style={styles.volumeSliderStyle}
              tabIndex={0}
              testId={testId !== undefined ? `${testId}-volume` : undefined}
            >
              <Box style={styles.volumeTrackStyle}>
                <Box style={styles.volumeFillStyle} />
              </Box>
              <Box ariaHidden style={styles.volumeThumbStyle} />
            </Box>

            <MotionView
              opacity={rateMotion.opacity}
              scale={rateMotion.scale}
              style={styles.motionWrapStyle}
              tier="micro"
              translateY={rateMotion.translateY}
            >
              <PressablePrimitive
                ariaLabel={`Playback rate ${String(state.playbackRate)}x`}
                onHoverIn={() => {
                  controller.setRateHovered(true);
                }}
                onHoverOut={() => {
                  controller.setRateHovered(false);
                  controller.setRatePressed(false);
                }}
                onPress={() => {
                  controller.cycleRate(onPlaybackRateChange, () => {
                    tactile.trigger("selection");
                  });
                }}
                onPressIn={() => {
                  controller.setRatePressed(true);
                }}
                onPressOut={() => {
                  controller.setRatePressed(false);
                }}
                style={styles.rateButtonStyle}
                testId={testId !== undefined ? `${testId}-rate` : undefined}
                type="button"
              >
                <Box as="span" key={String(state.playbackRate)} style={styles.rateBumpStyle}>
                  <TextPrimitive as="span" style={styles.rateTextStyle}>
                    {`${String(state.playbackRate)}x`}
                  </TextPrimitive>
                </Box>
              </PressablePrimitive>
            </MotionView>
          </Box>
        </Box>

        <Box style={styles.waveformRowStyle}>
          <MeasuredView onMeasure={handleWaveformMeasure} style={styles.measuredWrapStyle}>
            <Box
              ariaLabel="Audio waveform progress"
              ariaValueMax={state.duration}
              ariaValueMin={0}
              ariaValueNow={Math.round(state.currentTime)}
              ariaValueText={DurationFormatter.formatAccessibleDuration(state.currentTime)}
              onBlur={() => {
                controller.setWaveformFocused(false);
              }}
              onClick={(event) => {
                controller.handleWaveformClick(event, onSeek);
                waveformDoubleTap.handleTap({
                  clientX: event.clientX,
                  clientY: 0,
                  currentTarget: event.currentTarget,
                });
              }}
              onFocus={() => {
                controller.setWaveformFocused(shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                // A key shows the ring of a slider that a press has focused.
                if (shouldShowFocusRing()) {
                  controller.setWaveformFocused(true);
                }
                controller.handleSliderKeyDown(event, onSeek);
              }}
              onPointerCancel={(event) => {
                controller.handleWaveformPointerUp(event);
              }}
              onPointerDown={(event) => {
                controller.handleWaveformPointerDown(event, onSeek, () => {
                  tactile.trigger("selection");
                });
              }}
              onPointerLeave={() => {
                controller.handleWaveformPointerLeave();
              }}
              onPointerMove={(event) => {
                controller.handleWaveformPointerMove(event, onSeek);
              }}
              onPointerUp={(event) => {
                controller.handleWaveformPointerUp(event);
              }}
              role="slider"
              style={styles.waveformSliderStyle}
              tabIndex={0}
              testId={testId !== undefined ? `${testId}-waveform` : undefined}
            >
              <VectorCanvas
                ariaHidden
                height={state.waveHeight}
                paths={waveformPaths}
                testId={testId !== undefined ? `${testId}-waveform-svg` : undefined}
                width={state.waveWidth}
              />
              <Box ariaHidden style={styles.playheadStyle} />
              {state.hoverPreview !== null && styles.hoverPreviewStyle !== undefined ? (
                <Box
                  ariaHidden
                  style={styles.hoverPreviewStyle}
                  testId={testId !== undefined ? `${testId}-hover-time` : undefined}
                >
                  <TextPrimitive as="span" style={styles.hoverPreviewTextStyle}>
                    {formatMediaClock(state.hoverPreview.seconds)}
                  </TextPrimitive>
                </Box>
              ) : null}
            </Box>
            <MinimumWidth width={variant === "compact" ? 160 : 240} />
          </MeasuredView>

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
              style={styles.timeButtonStyle}
              testId={testId !== undefined ? `${testId}-time` : undefined}
              type="button"
            >
              <TextPrimitive as="span" style={styles.timeTextStyle}>
                {formatMediaProgress({
                  currentTime: state.currentTime,
                  duration: state.duration,
                  isRemaining: state.showRemaining,
                  isRtl,
                })}
              </TextPrimitive>
            </PressablePrimitive>
          </Box>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
