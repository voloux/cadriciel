import { useContext, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { ButtonRadiusResolver, SegmentedStyleResolver } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { TimePickerController } from "../controllers/time_picker_controller.js";
import { TimePickerStyleResolver } from "../styles/time_picker_style_resolver.js";
import { formatTimeSegment } from "../utils/format_time_segment.js";
import { TimePeriodLabels } from "../utils/time_period_labels.js";
import { TimePeriodSwitch } from "./TimePeriodSwitch.js";
import { TimeStepButton } from "./TimeStepButton.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";

import type { TimePickerProps } from "../types/time_picker_props.js";
import type { TimeSegment } from "../types/time_segment.js";

export function TimePicker(props: TimePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const { locale: i18nLocale } = useVolouxMessages();
  const locale = props.locale ?? i18nLocale;
  const periodLabels = useMemo(() => TimePeriodLabels.resolve(locale), [locale]);
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const hourFormat = props.hourFormat ?? "24";
  const minuteStep = Math.max(1, Math.min(30, props.minuteStep ?? 1));
  const secondStep = Math.max(1, Math.min(30, props.secondStep ?? 1));
  const showSeconds = props.showSeconds === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const scrubbingEnabled = config.interaction.scrubbing.enabled && !isDisabled;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const tone = props.tone ?? "brand";

  const segmentRefs = useRef<Partial<Record<TimeSegment, unknown>>>({});

  const modelOptions = {
    hours: props.hours,
    minutes: props.minutes,
    seconds: props.seconds,
    hourFormat,
    minuteStep,
    secondStep,
  };

  const [_temporalSnapshot, controller] = useMvcController<TemporalState, TimePickerController>(
    () => new TimePickerController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  useFormFieldValue({ hours: state.hours, minutes: state.minutes, seconds: state.seconds });

  const onChange = useFormFieldChange(props.onChange);
  const actionContextRef = useRef({ disabled: isDisabled, onChange, onHaptic: tactile.trigger });
  useEffect(() => {
    actionContextRef.current = { disabled: isDisabled, onChange, onHaptic: tactile.trigger };
  }, [isDisabled, onChange, tactile.trigger]);

  const hoursScrub = useScrubDrag({
    axis: "vertical",
    value: state.hours,
    step: 1,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextHours) => {
      controller.scrubSegment("hours", nextHours, actionContextRef.current);
    },
  });

  const minutesScrub = useScrubDrag({
    axis: "vertical",
    value: state.minutes,
    step: minuteStep,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextMinutes) => {
      controller.scrubSegment("minutes", nextMinutes, actionContextRef.current);
    },
  });

  const secondsScrub = useScrubDrag({
    axis: "vertical",
    value: state.seconds,
    step: secondStep,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextSeconds) => {
      controller.scrubSegment("seconds", nextSeconds, actionContextRef.current);
    },
  });

  const orderedSegments = useMemo<readonly TimeSegment[]>(
    () => (showSeconds ? ["hours", "minutes", "seconds"] : ["hours", "minutes"]),
    [showSeconds],
  );

  const rootStyle = useMemo(
    () =>
      TimePickerStyleResolver.resolveRootStyle({
        config,
        tokens,
        schemeTokens,
        isDisabled,
        style: props.style,
      }),
    [config, tokens, schemeTokens, isDisabled, props.style],
  );

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const stepButtonStyle = TimePickerStyleResolver.resolveStepButtonStyle(tokens, schemeTokens);
  const stepHoverBg = TonalFillResolver.resolve(schemeTokens);
  const stepHoverColor = schemeTokens.foreground;
  const semiboldWeight = TimePickerStyleResolver.resolveSemiboldWeight(config);
  const frameState = TimePickerStyleResolver.resolveFrameState({
    isDisabled,
    focusedSegment: state.focusedSegment,
    isInvalid,
  });

  return (
    <SurfaceFrame
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={formField?.labelId !== undefined ? undefined : "Time picker"}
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
      {/* Clocks read from left to right everywhere. */}
      <Box dir="ltr" style={TimePickerStyleResolver.resolveClockStyle(tokens)}>
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: tokens.spacing["0.5"] ?? 2,
          }}
        >
          <TimeStepButton
            ariaLabel="Increment hours"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                controller.stepHours(1, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepHours(1, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-inc` : undefined}
          />
          <Box
            ariaLabel="Hours"
            ariaValueMax={hourFormat === "12" ? 12 : 23}
            ariaValueMin={hourFormat === "12" ? 1 : 0}
            ariaValueNow={state.displayHour}
            ariaValueText={
              hourFormat === "12"
                ? `${String(state.displayHour)} ${periodLabels[state.isPm ? "PM" : "AM"]}`
                : undefined
            }
            onBlur={() => {
              controller.blurSegment("hours");
              formField?.notifyBlur();
            }}
            onFocus={() => {
              controller.focusSegment("hours", shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              controller.handleSegmentKeyDown("hours", event, {
                disabled: isDisabled,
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
              controller.stepHours(event.deltaY < 0 ? 1 : -1, actionContextRef.current);
            }}
            ref={(node) => {
              segmentRefs.current.hours = node;
            }}
            role="spinbutton"
            style={TimePickerStyleResolver.resolveSegmentBoxStyle({
              config,
              tokens,
              schemeTokens,
              tone,
              isFocused: state.focusedSegment === "hours",
              focusVisible: state.focusVisible,
              scrubbingEnabled,
              reducedMotion,
              semiboldWeight,
            })}
            tabIndex={isDisabled ? -1 : 0}
            testId={prefix !== undefined ? `${prefix}hours` : undefined}
          >
            <Box
              key={`h-${String(state.displayHour)}`}
              style={{
                display: "inline-flex",
                animation: TimePickerStyleResolver.resolveRollAnimation(
                  reducedMotion,
                  state.rollDirection.hours,
                ),
              }}
            >
              <TextPrimitive as="span">
                {formatTimeSegment(state.displayHour, locale)}
              </TextPrimitive>
            </Box>
          </Box>
          <TimeStepButton
            ariaLabel="Decrement hours"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                controller.stepHours(-1, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepHours(-1, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-dec` : undefined}
          />
        </Box>

        <TextPrimitive
          as="span"
          style={{
            fontSize: tokens.typography.lg.fontSize,
            fontWeight: semiboldWeight,
            color: schemeTokens.foregroundMuted,
          }}
        >
          :
        </TextPrimitive>

        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: tokens.spacing["0.5"] ?? 2,
          }}
        >
          <TimeStepButton
            ariaLabel="Increment minutes"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                controller.stepMinutes(minuteStep, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepMinutes(minuteStep, actionContextRef.current);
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
            onBlur={() => {
              controller.blurSegment("minutes");
              formField?.notifyBlur();
            }}
            onFocus={() => {
              controller.focusSegment("minutes", shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              controller.handleSegmentKeyDown("minutes", event, {
                disabled: isDisabled,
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
              controller.stepMinutes(
                event.deltaY < 0 ? minuteStep : -minuteStep,
                actionContextRef.current,
              );
            }}
            ref={(node) => {
              segmentRefs.current.minutes = node;
            }}
            role="spinbutton"
            style={TimePickerStyleResolver.resolveSegmentBoxStyle({
              config,
              tokens,
              schemeTokens,
              tone,
              isFocused: state.focusedSegment === "minutes",
              focusVisible: state.focusVisible,
              scrubbingEnabled,
              reducedMotion,
              semiboldWeight,
            })}
            tabIndex={isDisabled ? -1 : 0}
            testId={prefix !== undefined ? `${prefix}minutes` : undefined}
          >
            <Box
              key={`m-${String(state.minutes)}`}
              style={{
                display: "inline-flex",
                animation: TimePickerStyleResolver.resolveRollAnimation(
                  reducedMotion,
                  state.rollDirection.minutes,
                ),
              }}
            >
              <TextPrimitive as="span">{formatTimeSegment(state.minutes, locale)}</TextPrimitive>
            </Box>
          </Box>
          <TimeStepButton
            ariaLabel="Decrement minutes"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                controller.stepMinutes(-minuteStep, actionContextRef.current);
              });
            }}
            onPress={() => {
              controller.stepMinutes(-minuteStep, actionContextRef.current);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}minutes-dec` : undefined}
          />
        </Box>

        {showSeconds ? (
          <>
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.lg.fontSize,
                fontWeight: semiboldWeight,
                color: schemeTokens.foregroundMuted,
              }}
            >
              :
            </TextPrimitive>
            <Box
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: tokens.spacing["0.5"] ?? 2,
              }}
            >
              <TimeStepButton
                ariaLabel="Increment seconds"
                disabled={isDisabled}
                hoverBackgroundColor={stepHoverBg}
                hoverColor={stepHoverColor}
                iconName="chevron-up"
                onHoldEnd={secondsScrub.stopHoldRepeat}
                onHoldStart={() => {
                  secondsScrub.startHoldRepeat(() => {
                    controller.stepSeconds(secondStep, actionContextRef.current);
                  });
                }}
                onPress={() => {
                  controller.stepSeconds(secondStep, actionContextRef.current);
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
                onBlur={() => {
                  controller.blurSegment("seconds");
                  formField?.notifyBlur();
                }}
                onFocus={() => {
                  controller.focusSegment("seconds", shouldShowFocusRing());
                }}
                onKeyDown={(event) => {
                  controller.handleSegmentKeyDown("seconds", event, {
                    disabled: isDisabled,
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
                  controller.stepSeconds(
                    event.deltaY < 0 ? secondStep : -secondStep,
                    actionContextRef.current,
                  );
                }}
                ref={(node) => {
                  segmentRefs.current.seconds = node;
                }}
                role="spinbutton"
                style={TimePickerStyleResolver.resolveSegmentBoxStyle({
                  config,
                  tokens,
                  schemeTokens,
                  tone,
                  isFocused: state.focusedSegment === "seconds",
                  focusVisible: state.focusVisible,
                  scrubbingEnabled,
                  reducedMotion,
                  semiboldWeight,
                })}
                tabIndex={isDisabled ? -1 : 0}
                testId={prefix !== undefined ? `${prefix}seconds` : undefined}
              >
                <Box
                  key={`s-${String(state.seconds)}`}
                  style={{
                    display: "inline-flex",
                    animation: TimePickerStyleResolver.resolveRollAnimation(
                      reducedMotion,
                      state.rollDirection.seconds,
                    ),
                  }}
                >
                  <TextPrimitive as="span">
                    {formatTimeSegment(state.seconds, locale)}
                  </TextPrimitive>
                </Box>
              </Box>
              <TimeStepButton
                ariaLabel="Decrement seconds"
                disabled={isDisabled}
                hoverBackgroundColor={stepHoverBg}
                hoverColor={stepHoverColor}
                iconName="chevron-down"
                onHoldEnd={secondsScrub.stopHoldRepeat}
                onHoldStart={() => {
                  secondsScrub.startHoldRepeat(() => {
                    controller.stepSeconds(-secondStep, actionContextRef.current);
                  });
                }}
                onPress={() => {
                  controller.stepSeconds(-secondStep, actionContextRef.current);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={stepButtonStyle}
                testId={prefix !== undefined ? `${prefix}seconds-dec` : undefined}
              />
            </Box>
          </>
        ) : null}
      </Box>

      {hourFormat === "12" ? (
        <TimePeriodSwitch
          activeBackgroundColor={schemeTokens.ramps[tone].step9}
          activeColor={schemeTokens.ramps[tone].onSolid}
          borderRadius={ButtonRadiusResolver.resolve(tokens, "sm")}
          disabled={isDisabled}
          fontSize={tokens.typography.sm.fontSize}
          isPm={state.isPm}
          labels={periodLabels}
          mutedColor={SegmentedStyleResolver.resolveInactiveColor(
            config.color.contrast,
            schemeTokens,
          )}
          onSelectPeriod={(period) => {
            controller.setPeriod(period, actionContextRef.current);
          }}
          paddingInline={tokens.spacing["1.5"] ?? 6}
          reducedMotion={reducedMotion}
          testId={prefix !== undefined ? `${prefix}period` : undefined}
          trackBackgroundColor={SegmentedStyleResolver.resolveTrackColor(schemeTokens)}
        />
      ) : null}
    </SurfaceFrame>
  );
}
