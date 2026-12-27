import { useContext, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BorderStyleResolver, PillRadiusResolver, getUniqueKeys } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { formatTimeSegment } from "../../time-picker/index.js";
import { defaultDurationPresets } from "../constants/default_duration_presets.js";
import { DurationPickerController } from "../controllers/duration_picker_controller.js";
import { DurationPickerStyleResolver } from "../styles/duration_picker_style_resolver.js";
import { DurationPresetButton } from "./DurationPresetButton.js";
import { DurationStepButton } from "./DurationStepButton.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DurationPickerProps } from "../types/duration_picker_props.js";
import type { DurationSegment } from "../types/duration_segment.js";

export function DurationPicker(props: DurationPickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = useVolouxContext().direction === "rtl";

  const minSeconds = Math.max(0, props.minSeconds ?? 0);
  const maxSeconds = props.maxSeconds;
  const showSeconds = props.showSeconds !== false;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const scrubbingEnabled = config.interaction.scrubbing.enabled && !isDisabled;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const tone = props.tone ?? "brand";
  const presets = props.presets ?? defaultDurationPresets;
  const presetKeys = getUniqueKeys(presets.map((preset) => preset.label));

  const segmentRefs = useRef<Partial<Record<DurationSegment, unknown>>>({});

  const modelOptions = {
    totalSeconds: props.totalSeconds,
    defaultTotalSeconds: props.defaultTotalSeconds,
    minSeconds,
    maxSeconds,
  };

  const [_temporalSnapshot, controller] = useMvcController<TemporalState, DurationPickerController>(
    () => new DurationPickerController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  useFormFieldValue(state.totalSeconds);
  const onChange = useFormFieldChange(props.onChange);
  const actionContextRef = useRef({ disabled: isDisabled, onChange, onHaptic: tactile.trigger });
  useEffect(() => {
    actionContextRef.current = { disabled: isDisabled, onChange, onHaptic: tactile.trigger };
  }, [isDisabled, onChange, tactile.trigger]);

  const hoursScrub = useScrubDrag({
    axis: "vertical",
    value: state.totalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 3600,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      controller.scrubTotal(nextTotal, actionContextRef.current);
    },
  });

  const minutesScrub = useScrubDrag({
    axis: "vertical",
    value: state.totalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 60,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      controller.scrubTotal(nextTotal, actionContextRef.current);
    },
  });

  const secondsScrub = useScrubDrag({
    axis: "vertical",
    value: state.totalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 1,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      controller.scrubTotal(nextTotal, actionContextRef.current);
    },
  });

  const orderedSegments = useMemo<readonly DurationSegment[]>(
    () => (showSeconds ? ["hours", "minutes", "seconds"] : ["hours", "minutes"]),
    [showSeconds],
  );

  const rootStyle = useMemo(
    () =>
      DurationPickerStyleResolver.resolveRootStyle({
        config,
        tokens,
        schemeTokens,
        isDisabled,
        style: props.style,
      }),
    [config, tokens, schemeTokens, isDisabled, props.style],
  );

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const stepButtonStyle = DurationPickerStyleResolver.resolveStepButtonStyle(tokens, schemeTokens);
  const stepHoverBg = TonalFillResolver.resolve(schemeTokens);
  const stepHoverColor = schemeTokens.foreground;
  const weights = DurationPickerStyleResolver.resolveFontWeights(config);
  const unitSuffixStyle: PrimitiveStyle = {
    color: schemeTokens.foregroundMuted,
    fontWeight: weights.regular,
    marginInlineStart: 2,
  };
  const frameState = DurationPickerStyleResolver.resolveFrameState({
    isDisabled,
    focusedSegment: state.focusedSegment,
    isInvalid,
  });
  const rollAnimation = DurationPickerStyleResolver.resolveRollAnimation(
    reducedMotion,
    state.rollDirection,
  );

  return (
    <SurfaceFrame
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={formField?.labelId !== undefined ? undefined : "Duration picker"}
      ariaLabelledBy={formField?.labelId}
      emphasis={emphasis}
      focused={state.focusedSegment !== null && state.focusVisible}
      id={props.id ?? formField?.fieldId}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      role="group"
      state={frameState}
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone={isInvalid ? "danger" : "neutral"}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["2"] ?? 8,
          fontFamily: config.typography.fontFamily.mono.join(", "),
        }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: tokens.spacing["0.5"] ?? 2,
          }}
        >
          <DurationStepButton
            ariaLabel="Add 1 hour"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                controller.stepBy(3600, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepBy(3600, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-inc` : undefined}
          />
          <Box
            ariaLabel="Hours"
            ariaValueMin={0}
            ariaValueNow={state.hours}
            ariaValueText={state.accessibleSummary}
            onBlur={() => {
              controller.blurSegment("hours");
            }}
            onFocus={() => {
              controller.focusSegment("hours", shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              controller.handleSegmentKeyDown("hours", 3600, event, {
                disabled: isDisabled,
                isRtl,
                orderedSegments,
                segmentNodes: segmentRefs.current,
                onChange,
                onHaptic: tactile.trigger,
              });
            }}
            onLostPointerCapture={hoursScrub.handlers.onLostPointerCapture}
            onPointerCancel={hoursScrub.handlers.onPointerCancel}
            onPointerDown={hoursScrub.handlers.onPointerDown}
            onPointerMove={hoursScrub.handlers.onPointerMove}
            onPointerUp={hoursScrub.handlers.onPointerUp}
            onWheel={(event) => {
              if (!scrubbingEnabled || state.focusedSegment !== "hours") {
                return;
              }
              event.preventDefault();
              controller.stepBy(event.deltaY < 0 ? 3600 : -3600, actionContextRef.current);
            }}
            ref={(node) => {
              segmentRefs.current.hours = node;
            }}
            role="spinbutton"
            style={DurationPickerStyleResolver.resolveSegmentBoxStyle({
              config,
              tokens,
              schemeTokens,
              tone,
              isFocused: state.focusedSegment === "hours",
              focusVisible: state.focusVisible,
              scrubbingEnabled,
              reducedMotion,
              semiboldWeight: weights.semibold,
            })}
            tabIndex={isDisabled ? -1 : 0}
            testId={prefix !== undefined ? `${prefix}hours` : undefined}
          >
            <Box
              key={`dh-${String(state.hours)}`}
              style={{ display: "inline-flex", animation: rollAnimation }}
            >
              <TextPrimitive as="span">{formatTimeSegment(state.hours)}</TextPrimitive>
              <TextPrimitive as="span" style={unitSuffixStyle}>
                h
              </TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 hour"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                controller.stepBy(-3600, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepBy(-3600, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-dec` : undefined}
          />
        </Box>

        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: tokens.spacing["0.5"] ?? 2,
          }}
        >
          <DurationStepButton
            ariaLabel="Add 1 minute"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                controller.stepBy(60, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepBy(60, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}minutes-inc` : undefined}
          />
          <Box
            ariaLabel="Minutes"
            ariaValueMax={59}
            ariaValueMin={0}
            ariaValueNow={state.minutes}
            ariaValueText={state.accessibleSummary}
            onBlur={() => {
              controller.blurSegment("minutes");
            }}
            onFocus={() => {
              controller.focusSegment("minutes", shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              controller.handleSegmentKeyDown("minutes", 60, event, {
                disabled: isDisabled,
                isRtl,
                orderedSegments,
                segmentNodes: segmentRefs.current,
                onChange,
                onHaptic: tactile.trigger,
              });
            }}
            onLostPointerCapture={minutesScrub.handlers.onLostPointerCapture}
            onPointerCancel={minutesScrub.handlers.onPointerCancel}
            onPointerDown={minutesScrub.handlers.onPointerDown}
            onPointerMove={minutesScrub.handlers.onPointerMove}
            onPointerUp={minutesScrub.handlers.onPointerUp}
            onWheel={(event) => {
              if (!scrubbingEnabled || state.focusedSegment !== "minutes") {
                return;
              }
              event.preventDefault();
              controller.stepBy(event.deltaY < 0 ? 60 : -60, actionContextRef.current);
            }}
            ref={(node) => {
              segmentRefs.current.minutes = node;
            }}
            role="spinbutton"
            style={DurationPickerStyleResolver.resolveSegmentBoxStyle({
              config,
              tokens,
              schemeTokens,
              tone,
              isFocused: state.focusedSegment === "minutes",
              focusVisible: state.focusVisible,
              scrubbingEnabled,
              reducedMotion,
              semiboldWeight: weights.semibold,
            })}
            tabIndex={isDisabled ? -1 : 0}
            testId={prefix !== undefined ? `${prefix}minutes` : undefined}
          >
            <Box
              key={`dm-${String(state.minutes)}`}
              style={{ display: "inline-flex", animation: rollAnimation }}
            >
              <TextPrimitive as="span">{formatTimeSegment(state.minutes)}</TextPrimitive>
              <TextPrimitive as="span" style={unitSuffixStyle}>
                m
              </TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 minute"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                controller.stepBy(-60, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepBy(-60, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}minutes-dec` : undefined}
          />
        </Box>

        {showSeconds ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: tokens.spacing["0.5"] ?? 2,
            }}
          >
            <DurationStepButton
              ariaLabel="Add 1 second"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-up"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  controller.stepBy(1, actionContextRef.current);
                });
              }}
              onPress={() => {
                controller.stepBy(1, actionContextRef.current);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={stepButtonStyle}
              testId={prefix !== undefined ? `${prefix}seconds-inc` : undefined}
            />
            <Box
              ariaLabel="Seconds"
              ariaValueMax={59}
              ariaValueMin={0}
              ariaValueNow={state.seconds}
              ariaValueText={state.accessibleSummary}
              onBlur={() => {
                controller.blurSegment("seconds");
              }}
              onFocus={() => {
                controller.focusSegment("seconds", shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                controller.handleSegmentKeyDown("seconds", 1, event, {
                  disabled: isDisabled,
                  isRtl,
                  orderedSegments,
                  segmentNodes: segmentRefs.current,
                  onChange,
                  onHaptic: tactile.trigger,
                });
              }}
              onLostPointerCapture={secondsScrub.handlers.onLostPointerCapture}
              onPointerCancel={secondsScrub.handlers.onPointerCancel}
              onPointerDown={secondsScrub.handlers.onPointerDown}
              onPointerMove={secondsScrub.handlers.onPointerMove}
              onPointerUp={secondsScrub.handlers.onPointerUp}
              onWheel={(event) => {
                if (!scrubbingEnabled || state.focusedSegment !== "seconds") {
                  return;
                }
                event.preventDefault();
                controller.stepBy(event.deltaY < 0 ? 1 : -1, actionContextRef.current);
              }}
              ref={(node) => {
                segmentRefs.current.seconds = node;
              }}
              role="spinbutton"
              style={DurationPickerStyleResolver.resolveSegmentBoxStyle({
                config,
                tokens,
                schemeTokens,
                tone,
                isFocused: state.focusedSegment === "seconds",
                focusVisible: state.focusVisible,
                scrubbingEnabled,
                reducedMotion,
                semiboldWeight: weights.semibold,
              })}
              tabIndex={isDisabled ? -1 : 0}
              testId={prefix !== undefined ? `${prefix}seconds` : undefined}
            >
              <Box
                key={`ds-${String(state.seconds)}`}
                style={{ display: "inline-flex", animation: rollAnimation }}
              >
                <TextPrimitive as="span">{formatTimeSegment(state.seconds)}</TextPrimitive>
                <TextPrimitive as="span" style={unitSuffixStyle}>
                  s
                </TextPrimitive>
              </Box>
            </Box>
            <DurationStepButton
              ariaLabel="Subtract 1 second"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-down"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  controller.stepBy(-1, actionContextRef.current);
                });
              }}
              onPress={() => {
                controller.stepBy(-1, actionContextRef.current);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={stepButtonStyle}
              testId={prefix !== undefined ? `${prefix}seconds-dec` : undefined}
            />
          </Box>
        ) : null}
      </Box>

      <TextPrimitive
        as="span"
        style={{ fontSize: tokens.typography.xs.fontSize, color: schemeTokens.foregroundMuted }}
        testId={prefix !== undefined ? `${prefix}summary` : undefined}
      >
        {state.accessibleSummary}
      </TextPrimitive>

      {presets.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
          testId={prefix !== undefined ? `${prefix}presets` : undefined}
        >
          {presets.map((preset, index) => {
            const isSelected = state.totalSeconds === preset.seconds;
            return (
              <DurationPresetButton
                disabled={isDisabled}
                isSelected={isSelected}
                key={presetKeys[index]}
                label={preset.label}
                onPress={() => {
                  controller.commitSeconds(preset.seconds, actionContextRef.current);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: PillRadiusResolver.resolveChip(tokens),
                  ...BorderStyleResolver.resolve(
                    tokens,
                    schemeTokens,
                    isSelected ? schemeTokens.ramps[tone].step9 : schemeTokens.borderSubtle,
                  ),
                  backgroundColor: isSelected
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                    : "transparent",
                  color: isSelected ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: isSelected ? weights.semibold : weights.regular,
                }}
                testId={prefix !== undefined ? `${prefix}preset-${preset.label}` : undefined}
              />
            );
          })}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
