import { useContext, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useBreakpoint,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useNarrowContainer } from "../../../hooks/use-narrow-container/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BorderStyleResolver, ButtonRadiusResolver } from "../../../shared/index.js";
import { Calendar, CalendarLocaleFormatter } from "../../calendar/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { DateRangePickerController } from "../controllers/date_range_picker_controller.js";
import { DateRangePickerStyleResolver } from "../styles/date_range_picker_style_resolver.js";
import { DateRangeActionButton } from "./DateRangeActionButton.js";
import { DateRangeHeaderButton } from "./DateRangeHeaderButton.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";

import type { DateRangePickerProps } from "../types/date_range_picker_props.js";

export function DateRangePicker(props: DateRangePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { locale: contextLocale, messages } = useVolouxMessages();
  const formField = useContext(FormFieldContext);
  const resolvedLocale = props.locale ?? contextLocale;
  const resolvedCalendar = props.calendar ?? config.defaults.date.calendar;
  const resolvedTimeZone = props.timeZone ?? config.defaults.date.timeZone;
  const isRtl = direction === "rtl";
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const tone = props.tone ?? "brand";
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isReadOnly = props.readOnly === true;
  const isNonInteractive = isDisabled || isReadOnly;

  const modelOptions = {
    value: props.value,
    defaultValue: props.defaultValue,
    referenceDate: props.referenceDate,
    timeZone: resolvedTimeZone,
    minDate: props.minDate,
    maxDate: props.maxDate,
  };

  const [_temporalSnapshot, controller] = useMvcController<
    TemporalState,
    DateRangePickerController
  >(
    () => new DateRangePickerController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const breakpoint = useBreakpoint();
  const rootRef = useRef<unknown>(null);
  const isNarrowContainer = useNarrowContainer(rootRef);
  const isCompact = isNarrowContainer || (breakpoint.width > 0 && breakpoint.isBelow("md"));

  const presets = controller.resolvePresets(props.presets);

  const onChange = useFormFieldChange(props.onChange);
  useFormFieldValue(state.range, state.range.start !== null && state.range.end === null);

  const monthSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: !isDisabled && state.dragPreview === null,
    onSwipeCommit: (dir) => {
      const step: -1 | 1 = (dir === -1) === isRtl ? -1 : 1;
      controller.shiftMonths(step, { disabled: isDisabled, onHaptic: tactile.trigger });
    },
  });

  const rootStyle = useMemo(
    () =>
      DateRangePickerStyleResolver.resolveRootStyle({
        config,
        tokens,
        schemeTokens,
        isDisabled,
        reducedMotion,
        style: props.style,
      }),
    [config, tokens, schemeTokens, isDisabled, reducedMotion, props.style],
  );

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const navSize = TextScaleResolver.resolveRoom(tokens, 28);
  const navHitSlop = Math.max(0, Math.ceil((config.geometry.touchTargetMin - navSize) / 2));
  const monthHeaderStyle = DateRangePickerStyleResolver.resolveMonthHeaderStyle(tokens);
  const weights = DateRangePickerStyleResolver.resolveFontWeights(config);
  const focusRingShadow = DateRangePickerStyleResolver.resolveFocusRingShadow(config, schemeTokens);
  const navAnimation = DateRangePickerStyleResolver.resolveNavAnimation(
    reducedMotion,
    state.navDirection,
  );
  const activeHover =
    state.range.start !== null && state.range.end === null ? state.hoverDate : null;
  const formattedLeftTitle = CalendarLocaleFormatter.formatHeaderLabel({
    year: state.leftYear,
    month: state.leftMonth,
    view: state.leftView,
    locale: resolvedLocale,
    calendar: resolvedCalendar,
    fallback: state.leftTitle,
  });
  const formattedRightTitle = CalendarLocaleFormatter.formatHeaderLabel({
    year: state.rightYear,
    month: state.rightMonth,
    view: state.rightView,
    locale: resolvedLocale,
    calendar: resolvedCalendar,
    fallback: state.rightTitle,
  });

  return (
    <SurfaceFrame
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={
        props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Choose date range")
      }
      ariaLabelledBy={formField?.labelId}
      emphasis="outline"
      id={props.id ?? formField?.fieldId}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      ref={rootRef}
      role="group"
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone={isInvalid ? "danger" : "neutral"}
    >
      <Box style={DateRangePickerStyleResolver.resolveContentStyle(tokens, isCompact)}>
        {presets.length > 0 ? (
          <Box
            style={
              isCompact
                ? {
                    display: "flex",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                    paddingBottom: tokens.spacing["2"] ?? 8,
                    borderWidth: 0,
                    borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                    borderStyle: "solid",
                    borderBottomColor: schemeTokens.borderSubtle,
                  }
                : {
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["1.5"] ?? 6,
                    paddingInlineEnd: tokens.spacing["3"] ?? 12,
                    borderWidth: 0,
                    borderInlineEndWidth: BorderStyleResolver.resolveWidth(tokens),
                    borderStyle: "solid",
                    borderInlineEndColor: schemeTokens.borderSubtle,
                    minWidth: 120,
                    maxWidth: 200,
                    flexShrink: 0,
                  }
            }
            testId={prefix !== undefined ? `${prefix}presets` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foregroundMuted,
                fontWeight: weights.semibold,
                marginBottom: isCompact ? undefined : (tokens.spacing["1"] ?? 4),
                paddingInline: isCompact ? undefined : (tokens.spacing["2"] ?? 8),
              }}
            >
              Presets
            </TextPrimitive>
            {presets.map((preset) => {
              const presetRange = controller.resolvePresetRange(preset);
              const isUnavailable = presetRange === null;
              const isSelected =
                presetRange !== null &&
                presetRange.start === state.range.start &&
                presetRange.end === state.range.end;
              return (
                <DateRangeActionButton
                  ariaPressed={isSelected}
                  disabled={isDisabled || isUnavailable}
                  key={preset.id}
                  label={preset.label}
                  onPress={() => {
                    // Looked up again, as the day can have changed since the picker was drawn.
                    const current = controller.resolvePresets(props.presets);
                    controller.selectPreset(current.find(({ id }) => id === preset.id) ?? preset, {
                      nonInteractive: isNonInteractive,
                      onChange,
                      onHaptic: tactile.trigger,
                    });
                  }}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1.5"] ?? 6,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor: isSelected
                      ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                      : "transparent",
                    color: isSelected ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: isSelected ? weights.semibold : weights.regular,
                    textAlign: "start",
                    cursor: isDisabled || isUnavailable ? "not-allowed" : "pointer",
                    // A disabled picker is faded as a whole.
                    opacity:
                      isUnavailable && !isDisabled ? config.interaction.disabledOpacity : undefined,
                    width: "100%",
                  }}
                  testId={prefix !== undefined ? `${prefix}preset-${preset.id}` : undefined}
                />
              );
            })}
          </Box>
        ) : null}

        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            // Without room for two months, the picker shows one instead of squeezing them.
            flexShrink: isCompact ? 1 : 0,
            minWidth: 0,
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", gap: tokens.spacing["3"] ?? 12 }}>
            <Box style={monthHeaderStyle}>
              <DateRangeHeaderButton
                ariaLabel={messages.previousMonth}
                disabled={isDisabled}
                hitSlop={navHitSlop}
                onBlur={() => {
                  controller.clearNavFocused("prev");
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    controller.setNavFocused("prev");
                  }
                }}
                onHoverIn={() => {
                  controller.setNavHovered("prev");
                }}
                onHoverOut={() => {
                  controller.clearNavHovered("prev");
                }}
                onPress={() => {
                  controller.shiftMonths(-1, { disabled: isDisabled, onHaptic: tactile.trigger });
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: navSize,
                  height: navSize,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  backgroundColor:
                    state.navHovered === "prev"
                      ? TonalFillResolver.resolve(schemeTokens)
                      : "transparent",
                  boxShadow: state.navFocused === "prev" ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  color: schemeTokens.foreground,
                }}
                testId={prefix !== undefined ? `${prefix}prev` : undefined}
              >
                <Icon mirrorInRtl name="chevron-left" size="md" />
              </DateRangeHeaderButton>

              <DateRangeHeaderButton
                ariaLabel={`Switch left calendar view from ${state.leftView}`}
                disabled={isDisabled}
                onBlur={() => {
                  controller.clearNavFocused("left-title");
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    controller.setNavFocused("left-title");
                  }
                }}
                onHoverIn={() => {
                  controller.setNavHovered("left-title");
                }}
                onHoverOut={() => {
                  controller.clearNavHovered("left-title");
                }}
                onPress={() => {
                  controller.cycleLeftView(tactile.trigger);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  backgroundColor:
                    state.navHovered === "left-title"
                      ? TonalFillResolver.resolve(schemeTokens)
                      : "transparent",
                  boxShadow: state.navFocused === "left-title" ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  color: schemeTokens.foreground,
                  fontSize: tokens.typography.sm.fontSize,
                  fontWeight: weights.semibold,
                }}
                testId={prefix !== undefined ? `${prefix}left-title` : undefined}
              >
                <TextPrimitive as="span">{formattedLeftTitle}</TextPrimitive>
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: state.leftView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size="sm" />
                </Box>
              </DateRangeHeaderButton>

              {isCompact ? (
                <DateRangeHeaderButton
                  ariaLabel={messages.nextMonth}
                  disabled={isDisabled}
                  hitSlop={navHitSlop}
                  onBlur={() => {
                    controller.clearNavFocused("next");
                  }}
                  onFocus={() => {
                    if (shouldShowFocusRing()) {
                      controller.setNavFocused("next");
                    }
                  }}
                  onHoverIn={() => {
                    controller.setNavHovered("next");
                  }}
                  onHoverOut={() => {
                    controller.clearNavHovered("next");
                  }}
                  onPress={() => {
                    controller.shiftMonths(1, { disabled: isDisabled, onHaptic: tactile.trigger });
                  }}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: navSize,
                    height: navSize,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor:
                      state.navHovered === "next"
                        ? TonalFillResolver.resolve(schemeTokens)
                        : "transparent",
                    boxShadow: state.navFocused === "next" ? focusRingShadow : undefined,
                    outline: "none",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    color: schemeTokens.foreground,
                  }}
                  testId={prefix !== undefined ? `${prefix}next` : undefined}
                >
                  <Icon mirrorInRtl name="chevron-right" size="md" />
                </DateRangeHeaderButton>
              ) : (
                <Box ariaHidden style={{ width: navSize, height: navSize }} />
              )}
            </Box>

            {isCompact ? null : (
              <Box style={monthHeaderStyle}>
                <Box ariaHidden style={{ width: navSize, height: navSize }} />

                <DateRangeHeaderButton
                  ariaLabel={`Switch right calendar view from ${state.rightView}`}
                  disabled={isDisabled}
                  onBlur={() => {
                    controller.clearNavFocused("right-title");
                  }}
                  onFocus={() => {
                    if (shouldShowFocusRing()) {
                      controller.setNavFocused("right-title");
                    }
                  }}
                  onHoverIn={() => {
                    controller.setNavHovered("right-title");
                  }}
                  onHoverOut={() => {
                    controller.clearNavHovered("right-title");
                  }}
                  onPress={() => {
                    controller.cycleRightView(tactile.trigger);
                  }}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: tokens.spacing["1"] ?? 4,
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor:
                      state.navHovered === "right-title"
                        ? TonalFillResolver.resolve(schemeTokens)
                        : "transparent",
                    boxShadow: state.navFocused === "right-title" ? focusRingShadow : undefined,
                    outline: "none",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    color: schemeTokens.foreground,
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: weights.semibold,
                  }}
                  testId={prefix !== undefined ? `${prefix}right-title` : undefined}
                >
                  <TextPrimitive as="span">{formattedRightTitle}</TextPrimitive>
                  <Box
                    ariaHidden
                    as="span"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: state.rightView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                      transition: reducedMotion
                        ? undefined
                        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size="sm" />
                  </Box>
                </DateRangeHeaderButton>

                <DateRangeHeaderButton
                  ariaLabel={messages.nextMonth}
                  disabled={isDisabled}
                  hitSlop={navHitSlop}
                  onBlur={() => {
                    controller.clearNavFocused("next");
                  }}
                  onFocus={() => {
                    if (shouldShowFocusRing()) {
                      controller.setNavFocused("next");
                    }
                  }}
                  onHoverIn={() => {
                    controller.setNavHovered("next");
                  }}
                  onHoverOut={() => {
                    controller.clearNavHovered("next");
                  }}
                  onPress={() => {
                    controller.shiftMonths(1, { disabled: isDisabled, onHaptic: tactile.trigger });
                  }}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: navSize,
                    height: navSize,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor:
                      state.navHovered === "next"
                        ? TonalFillResolver.resolve(schemeTokens)
                        : "transparent",
                    boxShadow: state.navFocused === "next" ? focusRingShadow : undefined,
                    outline: "none",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    color: schemeTokens.foreground,
                  }}
                  testId={prefix !== undefined ? `${prefix}next` : undefined}
                >
                  <Icon mirrorInRtl name="chevron-right" size="md" />
                </DateRangeHeaderButton>
              </Box>
            )}
          </Box>

          <Box
            key={`nav-${String(state.navEpoch)}`}
            onLostPointerCapture={monthSwipe.handlers.onLostPointerCapture}
            onPointerCancel={(event) => {
              monthSwipe.handlers.onPointerCancel(event);
              controller.cancelDrag();
            }}
            onPointerDown={monthSwipe.handlers.onPointerDown}
            onPointerMove={monthSwipe.handlers.onPointerMove}
            onPointerUp={(event) => {
              monthSwipe.handlers.onPointerUp(event);
              controller.cancelDrag();
            }}
            style={{
              display: "flex",
              flexDirection: "row",
              gap: tokens.spacing["3"] ?? 12,
              touchAction: monthSwipe.touchAction,
              transform:
                monthSwipe.offsetPx !== 0
                  ? `translate3d(${String(Math.round(monthSwipe.offsetPx * 0.35))}px, 0, 0)`
                  : undefined,
              animation: navAnimation,
            }}
            swipeDirections={monthSwipe.swipeDirections}
          >
            <Calendar
              calendar={resolvedCalendar}
              disableSwipe
              disabled={isDisabled}
              embedded
              firstDayOfWeek={props.firstDayOfWeek}
              hideHeader
              hoverDate={activeHover}
              locale={resolvedLocale}
              maxDate={props.maxDate}
              minDate={props.minDate}
              month={state.leftMonth}
              onDayPointerDown={(isoDate) => {
                controller.handleDayPointerDown(isoDate, isNonInteractive);
              }}
              onDayPointerEnter={(isoDate) => {
                controller.handleDayPointerEnter(isoDate, {
                  nonInteractive: isNonInteractive,
                  onHaptic: tactile.trigger,
                });
              }}
              onDayPointerUp={(isoDate) => {
                controller.handleDayPointerUp(isoDate, {
                  nonInteractive: isNonInteractive,
                  onChange,
                  onHaptic: tactile.trigger,
                });
              }}
              onHoverDate={(isoDate) => {
                controller.handleHoverDate(isoDate, isNonInteractive);
              }}
              onMonthChange={(nextYear, nextMonth) => {
                controller.setLeftMonth(nextYear, nextMonth);
              }}
              onSelectDate={(isoDate) => {
                controller.selectRangeDate(isoDate, {
                  nonInteractive: isNonInteractive,
                  onChange,
                  onHaptic: tactile.trigger,
                });
              }}
              onViewChange={(view) => {
                controller.setLeftView(view);
              }}
              rangeEnd={state.dragPreview !== null ? state.dragPreview.end : state.range.end}
              rangeStart={state.dragPreview !== null ? state.dragPreview.start : state.range.start}
              style={DateRangePickerStyleResolver.MONTH_STYLE}
              testId={prefix !== undefined ? `${prefix}left` : undefined}
              timeZone={resolvedTimeZone}
              todayDate={state.todayIso}
              tone={tone}
              view={state.leftView}
              year={state.leftYear}
            />

            {isCompact ? null : (
              <Calendar
                calendar={resolvedCalendar}
                disableSwipe
                disabled={isDisabled}
                embedded
                firstDayOfWeek={props.firstDayOfWeek}
                hideHeader
                hoverDate={activeHover}
                locale={resolvedLocale}
                maxDate={props.maxDate}
                minDate={props.minDate}
                month={state.rightMonth}
                onDayPointerDown={(isoDate) => {
                  controller.handleDayPointerDown(isoDate, isNonInteractive);
                }}
                onDayPointerEnter={(isoDate) => {
                  controller.handleDayPointerEnter(isoDate, {
                    nonInteractive: isNonInteractive,
                    onHaptic: tactile.trigger,
                  });
                }}
                onDayPointerUp={(isoDate) => {
                  controller.handleDayPointerUp(isoDate, {
                    nonInteractive: isNonInteractive,
                    onChange,
                    onHaptic: tactile.trigger,
                  });
                }}
                onHoverDate={(isoDate) => {
                  controller.handleHoverDate(isoDate, isNonInteractive);
                }}
                onMonthChange={(nextYear, nextMonth) => {
                  controller.setRightMonth(nextYear, nextMonth);
                }}
                onSelectDate={(isoDate) => {
                  controller.selectRangeDate(isoDate, {
                    nonInteractive: isNonInteractive,
                    onChange,
                    onHaptic: tactile.trigger,
                  });
                }}
                onViewChange={(view) => {
                  controller.setRightView(view);
                }}
                rangeEnd={state.dragPreview !== null ? state.dragPreview.end : state.range.end}
                rangeStart={
                  state.dragPreview !== null ? state.dragPreview.start : state.range.start
                }
                style={DateRangePickerStyleResolver.MONTH_STYLE}
                testId={prefix !== undefined ? `${prefix}right` : undefined}
                timeZone={resolvedTimeZone}
                todayDate={state.todayIso}
                tone={tone}
                view={state.rightView}
                year={state.rightYear}
              />
            )}
          </Box>

          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: tokens.spacing["2"] ?? 8,
              borderWidth: 0,
              borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
              borderStyle: "solid",
              borderTopColor: schemeTokens.borderSubtle,
            }}
          >
            <DateRangeActionButton
              ariaLabel={messages.jumpToToday}
              disabled={isDisabled}
              label={messages.today}
              onBlur={() => {
                controller.clearNavFocused("today");
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  controller.setNavFocused("today");
                }
              }}
              onHoverIn={() => {
                if (!isDisabled) {
                  controller.setNavHovered("today");
                }
              }}
              onHoverOut={() => {
                controller.clearNavHovered("today");
              }}
              onPress={() => {
                controller.jumpToday({
                  nonInteractive: isNonInteractive,
                  onChange,
                  onHaptic: tactile.trigger,
                });
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={{
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                borderWidth: 0,
                backgroundColor:
                  state.navHovered === "today"
                    ? TonalFillResolver.resolve(schemeTokens, "medium", tone)
                    : TonalFillResolver.resolve(schemeTokens, "subtle", tone),
                color: schemeTokens.ramps[tone].step11,
                boxShadow: state.navFocused === "today" ? focusRingShadow : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: weights.medium,
              }}
              testId={prefix !== undefined ? `${prefix}today` : undefined}
            />

            <DateRangeActionButton
              ariaLabel={messages.clearDateRange}
              disabled={isDisabled}
              label={messages.clear}
              onBlur={() => {
                controller.clearNavFocused("clear");
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  controller.setNavFocused("clear");
                }
              }}
              onHoverIn={() => {
                if (!isDisabled) {
                  controller.setNavHovered("clear");
                }
              }}
              onHoverOut={() => {
                controller.clearNavHovered("clear");
              }}
              onPress={() => {
                controller.clearRange({
                  nonInteractive: isNonInteractive,
                  onChange,
                  onHaptic: tactile.trigger,
                });
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={{
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                borderWidth: 0,
                backgroundColor:
                  state.navHovered === "clear"
                    ? TonalFillResolver.resolve(schemeTokens)
                    : "transparent",
                color: schemeTokens.foregroundMuted,
                boxShadow: state.navFocused === "clear" ? focusRingShadow : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: weights.medium,
              }}
              testId={prefix !== undefined ? `${prefix}clear` : undefined}
            />
          </Box>
        </Box>
      </Box>
    </SurfaceFrame>
  );
}
