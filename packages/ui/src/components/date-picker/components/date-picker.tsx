import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import {
  MotionView,
  useHaptics,
  usePresence,
  usePressMotion,
  useReducedMotion,
} from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useAdaptivePresentation } from "../../../hooks/use-adaptive-presentation.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Calendar } from "../../calendar/components/calendar.js";
import { formatIsoDate } from "../../calendar/utils/format-iso-date.js";
import { parseIsoDate } from "../../calendar/utils/parse-iso-date.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { DatePickerProps } from "../types/date-picker-props.js";

interface DatePickerKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

function getTodayIso(override: string | undefined): string {
  if (override !== undefined && parseIsoDate(override) !== null) {
    return override;
  }
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 240, height: 40 };

function hasBoundingRect(
  node: unknown,
): node is {
  readonly getBoundingClientRect: () => {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
} {
  return (
    typeof node === "object" &&
    node !== null &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

function readAnchorRect(node: unknown): BoundingRect {
  if (hasBoundingRect(node)) {
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  return DEFAULT_ANCHOR_RECT;
}

interface DatePickerActionButtonProps {
  readonly label: string;
  readonly ariaPressed?: boolean | undefined;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
}

function DatePickerActionButton(btnProps: DatePickerActionButtonProps): ReactElement {
  const { label, ariaPressed, style, testId, pressScale, pressOpacity, reducedMotion, onPress } =
    btnProps;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: false,
    pressScale,
    pressOpacity,
    hoverLift: 0,
    reducedMotion,
  });

  return (
    <MotionView
      opacity={pressMotion.opacity}
      scale={pressMotion.scale}
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaPressed={ariaPressed}
        onHoverIn={() => {
          setHovered(true);
        }}
        onHoverOut={() => {
          setHovered(false);
          setPressed(false);
        }}
        onPress={onPress}
        onPressIn={() => {
          setPressed(true);
        }}
        onPressOut={() => {
          setPressed(false);
        }}
        style={{
          ...style,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <TextPrimitive as="span">{label}</TextPrimitive>
      </PressablePrimitive>
    </MotionView>
  );
}

export function DatePicker(props: DatePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const presentation = useAdaptivePresentation();
  const isNativeSheet = presentation === "native-style";
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const popoverId = useId();
  const containerRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const isRtl = config.layout.direction === "rtl";

  const isControlled = props.value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string | null>(
    props.defaultValue ?? null,
  );
  const committedValue = isControlled ? (props.value ?? null) : uncontrolledValue;

  const [draftText, setDraftText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const initialParsed = parseIsoDate(committedValue);
  const [viewYear, setViewYear] = useState<number | undefined>(initialParsed?.year);
  const [viewMonth, setViewMonth] = useState<number | undefined>(initialParsed?.month);
  const popoverPresence = usePresence(open, { reducedMotion });
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [inputFocused, setInputFocused] = useState(false);
  const [triggerHovered, setTriggerHovered] = useState(false);
  const [triggerFocused, setTriggerFocused] = useState(false);

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isReadOnly = props.readOnly === true;
  const tone = props.tone ?? "brand";
  const displayValue = draftText ?? committedValue ?? "";

  const closeOverlay = useCallback((): void => {
    setOpen(false);
    setDraftText(null);
  }, []);

  useOutsidePress(containerRef, closeOverlay, open);

  const { onChange, minDate, maxDate, todayDate, disabledDates } = props;

  const commitDate = useCallback(
    (nextValue: string | null): void => {
      if (nextValue !== null) {
        if (minDate !== undefined && nextValue < minDate) {
          return;
        }
        if (maxDate !== undefined && nextValue > maxDate) {
          return;
        }
        if (disabledDates?.includes(nextValue) === true) {
          return;
        }
      }
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      const parsedNext = parseIsoDate(nextValue);
      if (parsedNext !== null) {
        setViewYear(parsedNext.year);
        setViewMonth(parsedNext.month);
      }
      setDraftText(null);
      if (onChange !== undefined) {
        onChange(nextValue);
      }
    },
    [isControlled, minDate, maxDate, disabledDates, onChange],
  );

  const restoreTriggerFocus = useCallback((): void => {
    focusDomElement(triggerRef.current);
  }, []);

  const handleTextChange = useCallback(
    (nextText: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      setDraftText(nextText);
      const trimmed = nextText.trim();
      if (trimmed.length === 0) {
        commitDate(null);
        return;
      }
      const parsed = parseIsoDate(trimmed);
      if (parsed !== null) {
        commitDate(formatIsoDate(parsed.year, parsed.month, parsed.day));
      }
    },
    [isDisabled, isReadOnly, commitDate],
  );

  const handleSelectDate = useCallback(
    (isoDate: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      haptics.trigger("selection");
      commitDate(isoDate);
      setOpen(false);
      restoreTriggerFocus();
    },
    [isDisabled, isReadOnly, haptics, commitDate, restoreTriggerFocus],
  );

  const handleToday = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    const todayIso = getTodayIso(todayDate);
    haptics.trigger("selection");
    commitDate(todayIso);
    setOpen(false);
    restoreTriggerFocus();
  }, [isDisabled, isReadOnly, todayDate, haptics, commitDate, restoreTriggerFocus]);

  const handleClear = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    haptics.trigger("impactLight");
    commitDate(null);
    setOpen(false);
    restoreTriggerFocus();
  }, [isDisabled, isReadOnly, haptics, commitDate, restoreTriggerFocus]);

  const openOverlay = useCallback((): void => {
    setAnchorRect(readAnchorRect(containerRef.current));
    // Always reopen on the committed value's month, not wherever the last session navigated to.
    const parsedCommitted = parseIsoDate(committedValue);
    setViewYear(parsedCommitted?.year);
    setViewMonth(parsedCommitted?.month);
    setOpen(true);
  }, [committedValue]);

  const handleToggle = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    haptics.trigger("impactLight");
    if (open) {
      closeOverlay();
    } else {
      openOverlay();
    }
  }, [isDisabled, isReadOnly, haptics, open, closeOverlay, openOverlay]);

  const handleKeyDown = useCallback(
    (event: DatePickerKeyEvent): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        closeOverlay();
        return;
      }
      if ((event.key === "ArrowDown" || event.key === "Enter") && !open) {
        event.preventDefault();
        openOverlay();
      }
    },
    [isDisabled, isReadOnly, open, closeOverlay, openOverlay],
  );

  // The trigger is a button: Enter/Space already toggle through onPress, so routing Enter
  // through handleKeyDown as well would open and immediately close the popover.
  const handleTriggerKeyDown = useCallback(
    (event: DatePickerKeyEvent): void => {
      if (event.key !== "Enter") {
        handleKeyDown(event);
      }
    },
    [handleKeyDown],
  );

  const handlePopoverKeyDown = useCallback(
    (event: DatePickerKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeOverlay();
        restoreTriggerFocus();
      }
    },
    [closeOverlay, restoreTriggerFocus],
  );

  const handleCalendarMonthChange = useCallback((nextYear: number, nextMonth: number): void => {
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  }, []);

  const floatingPosition = useFloatingPosition({
    open: open && !isNativeSheet,
    anchorRect,
    floatingRect: { x: 0, y: 0, width: 296, height: 340 },
    placement: "bottom-start",
    offset: tokens.spacing["1.5"] ?? 6,
  });
  const openUpward = floatingPosition.placement.startsWith("top");

  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      width: 240,
      fontFamily: uiFontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [uiFontFamily, props.style]);

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;

  let frameState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    frameState = "disabled";
  } else if (inputFocused || open) {
    frameState = "focus";
  } else if (isInvalid) {
    frameState = "invalid";
  }

  let inputRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    inputRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    inputRadius = 0;
  }
  const isBorderless = config.defaults.input.borderless && !isInvalid && !inputFocused && !open;
  const mediumWeight = resolveFontWeight(config.typography.weights.medium);
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    if (popoverPresence.phase === "exiting") {
      popoverAnimation = isNativeSheet
        ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    } else {
      popoverAnimation = isNativeSheet
        ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
  }

  return (
    <Box id={props.id} ref={containerRef} style={wrapperStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={config.defaults.input.emphasis}
        radius={inputRadius}
        state={frameState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["2.5"] ?? 10,
          gap: tokens.spacing["2"] ?? 8,
          borderWidth: isBorderless ? 0 : undefined,
          boxSizing: "border-box",
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaControls={popoverId}
          ariaDescribedBy={formField?.describedBy}
          ariaExpanded={open}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Date")}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          id={formField?.fieldId}
          onBlur={() => {
            setInputFocused(false);
            // Drop text that never became a committed date so the field shows the real value.
            setDraftText(null);
          }}
          onChangeText={handleTextChange}
          onFocus={() => {
            setInputFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder ?? "YYYY-MM-DD"}
          readOnly={isReadOnly}
          style={{
            flex: 1,
            borderWidth: 0,
            backgroundColor: "transparent",
            color: schemeTokens.foreground,
            fontFamily: uiFontFamily,
            fontSize: tokens.typography.sm.fontSize,
            fontVariantNumeric: "tabular-nums",
            outline: "none",
            minWidth: 0,
          }}
          testId={prefix !== undefined ? `${prefix}input` : undefined}
          value={displayValue}
        />

        <PressablePrimitive
          ariaControls={popoverId}
          ariaExpanded={open}
          ariaHasPopup="dialog"
          ariaLabel="Toggle calendar"
          disabled={isDisabled || isReadOnly}
          onBlur={() => {
            setTriggerFocused(false);
          }}
          onFocus={() => {
            setTriggerFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isDisabled && !isReadOnly) {
              setTriggerHovered(true);
            }
          }}
          onHoverOut={() => {
            setTriggerHovered(false);
          }}
          onKeyDown={handleTriggerKeyDown}
          onPress={handleToggle}
          ref={triggerRef}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 28,
            height: 28,
            borderRadius: tokens.radii.sm,
            borderWidth: 0,
            backgroundColor: triggerHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
            boxShadow: triggerFocused
              ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
              : undefined,
            outline: "none",
            cursor: isDisabled || isReadOnly ? "not-allowed" : "pointer",
            color:
              triggerHovered || triggerFocused
                ? schemeTokens.foreground
                : schemeTokens.foregroundMuted,
          }}
          testId={prefix !== undefined ? `${prefix}trigger` : undefined}
          type="button"
        >
          <Icon name="calendar3" size={16} />
        </PressablePrimitive>
      </SurfaceFrame>

      {popoverPresence.isMounted ? (
        <MotionView
          style={
            isNativeSheet
              ? {
                  position: "fixed",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: config.layout.zIndex.modal,
                  padding: tokens.spacing["3"] ?? 12,
                  boxSizing: "border-box",
                  pointerEvents: popoverPresence.phase === "exiting" ? "none" : undefined,
                }
              : {
                  position: "absolute",
                  ...(openUpward
                    ? { bottom: "100%", marginBottom: tokens.spacing["1.5"] ?? 6 }
                    : { top: "100%", marginTop: tokens.spacing["1.5"] ?? 6 }),
                  insetInlineStart: 0,
                  zIndex: config.layout.zIndex.popover,
                  pointerEvents: popoverPresence.phase === "exiting" ? "none" : undefined,
                }
          }
          tier="micro"
        >
          <Box onKeyDown={handlePopoverKeyDown}>
            <SurfaceFrame
              ariaLabel={props.ariaLabel ?? "Choose date"}
              emphasis="soft"
              id={popoverId}
              padding={tokens.spacing["2"] ?? 8}
              radius={tokens.radii.lg}
              role="dialog"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                transformOrigin: `${openUpward ? "bottom" : "top"} ${isRtl ? "right" : "left"}`,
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
                    paddingBottom: tokens.spacing["1.5"] ?? 6,
                    borderWidth: 0,
                    borderBottomWidth: 1,
                    borderStyle: "solid",
                    borderBottomColor: schemeTokens.borderSubtle,
                  }}
                  testId={prefix !== undefined ? `${prefix}presets` : undefined}
                >
                  {props.presets.map((preset) => {
                    const isPresetSelected = committedValue === preset.value;
                    return (
                      <DatePickerActionButton
                        ariaPressed={isPresetSelected}
                        key={`${preset.label}-${preset.value}`}
                        label={preset.label}
                        onPress={() => {
                          handleSelectDate(preset.value);
                        }}
                        pressOpacity={config.interaction.press.opacity}
                        pressScale={config.interaction.press.scale}
                        reducedMotion={reducedMotion}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          paddingInline: tokens.spacing["2"] ?? 8,
                          paddingBlock: tokens.spacing["1"] ?? 4,
                          borderRadius: tokens.radii.full,
                          borderWidth: 1,
                          borderStyle: "solid",
                          borderColor: isPresetSelected
                            ? schemeTokens.ramps[tone].step7
                            : schemeTokens.borderSubtle,
                          backgroundColor: isPresetSelected
                            ? schemeTokens.ramps[tone].step3
                            : schemeTokens.canvas,
                          color: isPresetSelected
                            ? schemeTokens.ramps[tone].step11
                            : schemeTokens.foreground,
                          fontSize: tokens.typography.xs.fontSize,
                          fontWeight: isPresetSelected ? semiboldWeight : mediumWeight,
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
                disabledDates={props.disabledDates}
                embedded
                firstDayOfWeek={props.firstDayOfWeek}
                maxDate={maxDate}
                minDate={minDate}
                month={viewMonth}
                onMonthChange={handleCalendarMonthChange}
                onSelectDate={handleSelectDate}
                testId={prefix !== undefined ? `${prefix}calendar` : undefined}
                todayDate={todayDate}
                tone={tone}
                value={committedValue}
                year={viewYear}
              />

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: tokens.spacing["1.5"] ?? 6,
                  borderWidth: 0,
                  borderTopWidth: 1,
                  borderStyle: "solid",
                  borderTopColor: schemeTokens.borderSubtle,
                }}
              >
                <DatePickerActionButton
                  label="Today"
                  onPress={handleToday}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: schemeTokens.ramps[tone].step3,
                    color: schemeTokens.ramps[tone].step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: mediumWeight,
                    cursor: "pointer",
                  }}
                  testId={prefix !== undefined ? `${prefix}today` : undefined}
                />

                <DatePickerActionButton
                  label="Clear"
                  onPress={handleClear}
                  pressOpacity={config.interaction.press.opacity}
                  pressScale={config.interaction.press.scale}
                  reducedMotion={reducedMotion}
                  style={{
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: mediumWeight,
                    cursor: "pointer",
                  }}
                  testId={prefix !== undefined ? `${prefix}clear` : undefined}
                />
              </Box>
            </SurfaceFrame>
          </Box>
        </MotionView>
      ) : null}
    </Box>
  );
}
