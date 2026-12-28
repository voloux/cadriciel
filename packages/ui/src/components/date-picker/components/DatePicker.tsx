import { useCallback, useContext, useId, useLayoutEffect, useMemo, useRef } from "react";

import { InputModalityController, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useAdaptivePresentation } from "../../../hooks/use-adaptive-presentation/index.js";
import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  AnchoredPanel,
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FieldPressController,
  FieldReachStyleResolver,
  InputSurfaceStyleResolver,
  MinimumWidth,
  PaintStyleResolver,
  PillRadiusResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { Calendar, CalendarStyleResolver } from "../../calendar/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { DatePickerController } from "../controllers/date_picker_controller.js";
import { DatePickerStyleResolver } from "../styles/date_picker_style_resolver.js";
import { DatePickerActionButton } from "./DatePickerActionButton.js";
import { DatePickerSegmentedInput } from "./DatePickerSegmentedInput.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";

import type { DatePickerProps } from "../types/date_picker_props.js";

export function DatePicker(props: DatePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { locale: contextLocale, messages } = useVolouxMessages();
  const resolvedLocale = props.locale ?? contextLocale;
  const resolvedCalendar = props.calendar ?? config.defaults.date.calendar;
  const resolvedTimeZone = props.timeZone ?? config.defaults.date.timeZone;
  const isSegmented = props.segmented ?? config.defaults.date.segmented;
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const presentation = useAdaptivePresentation();
  const isNativeSheet = presentation === "native-style";
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const popoverId = useId();
  const containerRef = useRef<unknown>(null);
  const inputRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const returnFocusRef = useRef<unknown>(null);
  const isRtl = direction === "rtl";

  const modelOptions = {
    value: props.value,
    defaultValue: props.defaultValue,
    minDate: props.minDate,
    maxDate: props.maxDate,
    disabledDates: props.disabledDates,
    todayDate: props.todayDate,
    timeZone: resolvedTimeZone,
  };

  const [_temporalSnapshot, controller] = useMvcController<TemporalState, DatePickerController>(
    () => new DatePickerController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  const popoverPresence = usePresence(state.open, { reducedMotion });

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill =
    given.fill ?? InputSurfaceStyleResolver.resolveFill(config, config.defaults.input.emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: config.defaults.input.emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const isReadOnly = props.readOnly === true;
  const tone = props.tone ?? "brand";
  const displayValue = state.draftText ?? state.selectedIso ?? "";

  const closeOverlay = useCallback((): void => {
    controller.closeOverlay();
  }, [controller]);

  const dismissOverlay = useCallback((): void => {
    controller.dismissOverlay();
  }, [controller]);

  useOutsidePress(containerRef, dismissOverlay, state.open);

  const { minDate, maxDate, todayDate } = props;
  const onChange = useFormFieldChange(props.onChange);
  useFormFieldValue(state.selectedIso, state.inputFocused);

  // The calendar takes the focus when it opens. Afterwards it goes back to the text that was being
  // typed, or to the button: in the text field, a finger would get the on-screen keyboard.
  useLayoutEffect(() => {
    if (state.open) {
      const isTyping =
        controller.getState().inputFocused && InputModalityController.isKeyboardActive();
      returnFocusRef.current = isTyping
        ? DomInteractionController.getActiveElement(containerRef.current)
        : triggerRef.current;
    }
  }, [controller, state.open]);

  const panelPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: state.open,
    inert: popoverPresence.phase === "exiting",
    sheet: isNativeSheet,
    align: "start",
    offset: tokens.spacing["1.5"] ?? 6,
    zIndex: config.layout.zIndex.popover,
  });

  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const wrapperStyle = useMemo(
    () => DatePickerStyleResolver.resolveWrapperStyle(tokens, uiFontFamily, given.outer),
    [tokens, uiFontFamily, given.outer],
  );

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const frameState = DatePickerStyleResolver.resolveFrameState({
    isDisabled,
    inputFocused: state.inputFocused,
    open: state.open,
    isInvalid,
  });
  const inputRadius = DatePickerStyleResolver.resolveInputRadius(
    tokens,
    config.defaults.input.shape,
  );
  const isBorderless =
    config.defaults.input.borderless && !isInvalid && !state.inputFocused && !state.open;
  const weights = DatePickerStyleResolver.resolveFontWeights(config);
  const focusRingShadow = DatePickerStyleResolver.resolveFocusRingShadow(config, fieldTokens);
  const popoverAnimation = DatePickerStyleResolver.resolvePopoverAnimation({
    reducedMotion,
    phase: popoverPresence.phase,
    isNativeSheet,
  });

  return (
    <Box id={props.id} ref={containerRef} style={wrapperStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={config.defaults.input.emphasis}
        fill={fieldFill}
        radius={inputRadius}
        ref={FieldPressController.observe}
        state={frameState}
        style={{
          ...DatePickerStyleResolver.resolveInputSurfaceStyle({
            config,
            tokens,
            schemeTokens,
            frameState,
            isInvalid,
            isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        {isSegmented ? (
          <DatePickerSegmentedInput
            activeBg={TonalFillResolver.resolve(fieldTokens, "subtle", tone)}
            activeColor={fieldTokens.ramps[tone].step11}
            ariaDescribedBy={formField?.describedBy}
            ariaErrorMessage={isInvalid ? formField.errorId : undefined}
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Date")}
            ariaRequired={formField?.required === true ? true : undefined}
            borderRadius={tokens.radii.sm}
            disabled={isDisabled}
            fontFamily={uiFontFamily}
            fontSize={tokens.typography.sm.fontSize}
            id={formField?.fieldId}
            locale={resolvedLocale}
            mutedColor={fieldTokens.foregroundMuted}
            onBlur={(event) => {
              controller.handleSegmentsBlur(event, onChange);
              formField?.notifyBlur();
            }}
            onFocus={() => {
              controller.setInputFocused(true);
            }}
            onSegmentKeyDown={(segment, event, moveFocus) => {
              controller.handleSegmentKeyDown(segment, event, {
                disabled: isDisabled,
                readOnly: isReadOnly,
                isRtl,
                moveFocus,
                onChange,
              });
            }}
            parts={controller.getParts()}
            testId={prefix !== undefined ? `${prefix}input` : undefined}
            textColor={fieldTokens.foreground}
          />
        ) : (
          <TextInputPrimitive
            {...literalTextInput}
            ariaControls={popoverPresence.isMounted ? popoverId : undefined}
            ariaDescribedBy={formField?.describedBy}
            ariaErrorMessage={isInvalid ? formField.errorId : undefined}
            ariaExpanded={state.open}
            ariaHasPopup="dialog"
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Date")}
            ariaRequired={formField?.required === true ? true : undefined}
            disabled={isDisabled}
            enterKeyHint="done"
            id={formField?.fieldId}
            onBlur={() => {
              controller.blurInput(inputRef.current);
              formField?.notifyBlur();
            }}
            onChangeText={(nextText) => {
              controller.handleTextChange(nextText, {
                disabled: isDisabled,
                readOnly: isReadOnly,
                onChange,
              });
            }}
            onFocus={() => {
              controller.setInputFocused(true);
            }}
            onKeyDown={(event) => {
              controller.handleKeyDown(event, { disabled: isDisabled, readOnly: isReadOnly });
            }}
            placeholder={props.placeholder ?? "YYYY-MM-DD"}
            readOnly={isReadOnly}
            ref={inputRef}
            role="combobox"
            style={{
              flex: 1,
              // The field decides on the width, not the input's own size.
              width: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              color: fieldTokens.foreground,
              fontFamily: uiFontFamily,
              fontSize: tokens.typography.sm.fontSize,
              fontVariantNumeric: "tabular-nums",
              outline: "none",
              minWidth: 0,
              ...FieldReachStyleResolver.resolve({
                start: DatePickerStyleResolver.resolveInputPadding(tokens),
                own: 2,
              }),
            }}
            testId={prefix !== undefined ? `${prefix}input` : undefined}
            value={displayValue}
          />
        )}

        <PressablePrimitive
          ariaControls={popoverPresence.isMounted ? popoverId : undefined}
          ariaExpanded={state.open}
          ariaHasPopup="dialog"
          ariaLabel="Toggle calendar"
          disabled={isDisabled || isReadOnly}
          onBlur={() => {
            controller.setTriggerFocused(false);
          }}
          onFocus={() => {
            controller.setTriggerFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isDisabled && !isReadOnly) {
              controller.setTriggerHovered(true);
            }
          }}
          onHoverOut={() => {
            controller.setTriggerHovered(false);
          }}
          onKeyDown={(event) => {
            controller.handleTriggerKeyDown(event, { disabled: isDisabled, readOnly: isReadOnly });
          }}
          onPress={() => {
            controller.handleToggle({
              disabled: isDisabled,
              readOnly: isReadOnly,
              triggerNode: triggerRef.current,
              onHaptic: haptics.trigger,
            });
          }}
          ref={triggerRef}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: TextScaleResolver.resolveRoom(tokens, 28),
            height: TextScaleResolver.resolveRoom(tokens, 28),
            borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
            borderWidth: 0,
            backgroundColor: state.triggerHovered
              ? TonalFillResolver.resolve(fieldTokens)
              : "transparent",
            boxShadow: state.triggerFocused ? focusRingShadow : undefined,
            outline: "none",
            cursor: isDisabled || isReadOnly ? "not-allowed" : "pointer",
            color:
              state.triggerHovered || state.triggerFocused
                ? fieldTokens.foreground
                : fieldTokens.foregroundMuted,
          }}
          testId={prefix !== undefined ? `${prefix}trigger` : undefined}
          type="button"
        >
          <Icon name="calendar3" size="md" />
        </PressablePrimitive>
      </SurfaceFrame>

      {popoverPresence.isMounted ? (
        <AnchoredPanel onRequestClose={closeOverlay} position={panelPosition}>
          <Box
            onKeyDown={(event) => {
              controller.handlePopoverKeyDown(event, returnFocusRef.current);
            }}
          >
            <SurfaceFrame
              ariaLabel={props.ariaLabel ?? "Choose date"}
              emphasis="soft"
              id={popoverId}
              padding={tokens.spacing["2"] ?? 8}
              radius={ComponentTokenOverrideResolver.resolveRadius(
                tokens,
                "popoverRadius",
                tokens.radii.lg,
              )}
              role="dialog"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                maxHeight: panelPosition.maxHeight,
                overflowY: "auto",
                transformOrigin: panelPosition.transformOrigin,
                animation: popoverAnimation,
              }}
              testID={prefix !== undefined ? `${prefix}popover` : undefined}
              tier="floating"
              tone="neutral"
            >
              {props.presets !== undefined && props.presets.length > 0 ? (
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: tokens.spacing["1.5"] ?? 6,
                    // The calendar sets the width of the panel, except in a sheet.
                    maxWidth: isNativeSheet
                      ? undefined
                      : CalendarStyleResolver.resolveMonthWidth(tokens),
                    paddingBottom: tokens.spacing["1.5"] ?? 6,
                    borderWidth: 0,
                    borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                    borderStyle: "solid",
                    borderBottomColor: schemeTokens.borderSubtle,
                  }}
                  testId={prefix !== undefined ? `${prefix}presets` : undefined}
                >
                  {props.presets.map((preset) => {
                    const isPresetSelected = state.selectedIso === preset.value;
                    return (
                      <DatePickerActionButton
                        ariaPressed={isPresetSelected}
                        disabled={controller.isDateDisabled(preset.value)}
                        key={`${preset.label}-${preset.value}`}
                        label={preset.label}
                        onPress={() => {
                          controller.handleSelectDate(preset.value, {
                            disabled: isDisabled,
                            readOnly: isReadOnly,
                            returnNode: returnFocusRef.current,
                            onChange,
                            onHaptic: haptics.trigger,
                          });
                        }}
                        pressOpacity={config.interaction.press.opacity}
                        pressScale={config.interaction.press.scale}
                        reducedMotion={reducedMotion}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          paddingInline: tokens.spacing["2"] ?? 8,
                          paddingBlock: tokens.spacing["1"] ?? 4,
                          borderRadius: PillRadiusResolver.resolveChip(tokens),
                          ...BorderStyleResolver.resolve(
                            tokens,
                            schemeTokens,
                            isPresetSelected
                              ? schemeTokens.ramps[tone].step7
                              : schemeTokens.borderSubtle,
                          ),
                          backgroundColor: isPresetSelected
                            ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                            : schemeTokens.canvas,
                          color: isPresetSelected
                            ? schemeTokens.ramps[tone].step11
                            : schemeTokens.foreground,
                          fontSize: tokens.typography.xs.fontSize,
                          fontWeight: isPresetSelected ? weights.semibold : weights.medium,
                          cursor: "pointer",
                        }}
                        testId={
                          prefix !== undefined
                            ? `${prefix}preset-${preset.label.toLowerCase().replaceAll(/\s+/g, "-")}`
                            : undefined
                        }
                      />
                    );
                  })}
                </Box>
              ) : null}

              <Calendar
                autoFocus={state.open}
                calendar={resolvedCalendar}
                disabledDates={props.disabledDates}
                embedded
                firstDayOfWeek={props.firstDayOfWeek}
                locale={resolvedLocale}
                maxDate={maxDate}
                minDate={minDate}
                month={state.calendarMonth}
                onMonthChange={(nextYear, nextMonth) => {
                  controller.handleCalendarMonthChange(nextYear, nextMonth);
                }}
                onSelectDate={(isoDate) => {
                  controller.handleSelectDate(isoDate, {
                    disabled: isDisabled,
                    readOnly: isReadOnly,
                    returnNode: returnFocusRef.current,
                    onChange,
                    onHaptic: haptics.trigger,
                  });
                }}
                style={isNativeSheet ? { width: "100%" } : undefined}
                testId={prefix !== undefined ? `${prefix}calendar` : undefined}
                timeZone={resolvedTimeZone}
                todayDate={todayDate}
                tone={tone}
                value={state.selectedIso}
                year={state.calendarYear}
              />

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: tokens.spacing["1.5"] ?? 6,
                  borderWidth: 0,
                  borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
                  borderStyle: "solid",
                  borderTopColor: schemeTokens.borderSubtle,
                }}
              >
                <DatePickerActionButton
                  disabled={controller.isDateDisabled(state.todayIso)}
                  label={messages.today}
                  onPress={() => {
                    controller.handleToday({
                      disabled: isDisabled,
                      readOnly: isReadOnly,
                      returnNode: returnFocusRef.current,
                      onChange,
                      onHaptic: haptics.trigger,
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
                    backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", tone),
                    color: schemeTokens.ramps[tone].step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: weights.medium,
                    cursor: "pointer",
                  }}
                  testId={prefix !== undefined ? `${prefix}today` : undefined}
                />

                <DatePickerActionButton
                  label={messages.clear}
                  onPress={() => {
                    controller.handleClear({
                      disabled: isDisabled,
                      readOnly: isReadOnly,
                      returnNode: returnFocusRef.current,
                      onChange,
                      onHaptic: haptics.trigger,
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
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: weights.medium,
                    cursor: "pointer",
                  }}
                  testId={prefix !== undefined ? `${prefix}clear` : undefined}
                />
              </Box>
            </SurfaceFrame>
          </Box>
        </AnchoredPanel>
      ) : null}
      <MinimumWidth width={DatePickerStyleResolver.resolveWidth(tokens)} />
    </Box>
  );
}
