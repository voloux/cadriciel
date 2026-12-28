import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  NestedEventGuard,
  isComposingKeyEvent,
  useMvcController,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useOptionWindow } from "../../../hooks/use-option-window/index.js";
import {
  AnchoredPanel,
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FieldPressController,
  FieldTextStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  MinimumWidth,
  OptionTypeaheadController,
  PaintStyleResolver,
  RowHeightStyleResolver,
  UiLabelStyleResolver,
  toIdPart,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { MultiSelectController } from "../controllers/multi_select_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MultiSelectKeyEvent } from "../types/multi_select_key_event.js";
import type { MultiSelectOption } from "../types/multi_select_option.js";
import type { MultiSelectProps } from "../types/multi_select_props.js";
import type { MultiSelectState } from "../types/multi_select_state.js";

export function MultiSelect(props: MultiSelectProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const listboxId = useId();
  const containerRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const searchRef = useRef<unknown>(null);
  const isTypingToSearchRef = useRef(false);
  const composingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  useFocusRecovery(containerRef);
  const [asyncOptions, setAsyncOptions] = useState<readonly MultiSelectOption[] | null>(null);
  const [asyncQuery, setAsyncQuery] = useState<string | undefined>(undefined);
  const [asyncLoading, setAsyncLoading] = useState(false);
  const [asyncError, setAsyncError] = useState<unknown>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const [highlightedChipValue, setHighlightedChipValue] = useState<string | null>(null);

  const effectiveOptions = asyncOptions ?? props.options;
  const isControlled = props.value !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isLoading = props.loading === true || asyncLoading;
  const debounceMs = Math.max(0, props.debounceMs ?? 180);
  const emphasis = config.defaults.input.emphasis;
  const searchable = props.searchable ?? true;
  const maxVisibleChips = Math.max(1, props.maxVisibleChips ?? 3);
  const tone = props.tone ?? "brand";

  const { onLoadOptions, onCreateOption } = props;
  const onChange = useFormFieldChange(props.onChange);

  const [state, controller] = useMvcController<MultiSelectState, MultiSelectController>(
    () =>
      new MultiSelectController({
        options: effectiveOptions,
        initialValues: props.value ?? props.defaultValue ?? [],
        controlled: isControlled,
        searchable,
        maxVisibleChips,
        min: props.min,
        max: props.max,
        disabled: isDisabled,
        invalid: isInvalid,
      }),
    (instance) => {
      instance.syncOptions({
        options: effectiveOptions,
        unlistedOptions: props.options,
        searchedQuery: asyncQuery,
        controlled: isControlled,
        value: props.value,
        searchable,
        maxVisibleChips,
        min: props.min,
        max: props.max,
        disabled: isDisabled,
        invalid: isInvalid,
        onChange,
      });
    },
  );
  useFormFieldValue(state.values);

  // Apps often pass a new function with each render, which is no reason to load again.
  const onLoadOptionsRef = useRef(onLoadOptions);
  useEffect(() => {
    onLoadOptionsRef.current = onLoadOptions;
  }, [onLoadOptions]);
  const loadsOptions = onLoadOptions !== undefined;

  useEffect(() => {
    if (!loadsOptions || !state.open || isDisabled) {
      return undefined;
    }
    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const abortController = new AbortController();
      abortRef.current = abortController;
      setAsyncLoading(true);
      setAsyncError(null);
      const execute = async (): Promise<void> => {
        try {
          const loaded = await onLoadOptionsRef.current?.(
            state.searchQuery,
            abortController.signal,
          );
          if (loaded !== undefined && !abortController.signal.aborted) {
            setAsyncOptions(loaded);
            setAsyncQuery(state.searchQuery);
            setAsyncLoading(false);
          }
        } catch (error: unknown) {
          if (!abortController.signal.aborted) {
            setAsyncError(error);
            setAsyncLoading(false);
          }
        }
      };
      void execute();
    }, debounceMs);
    return (): void => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [debounceMs, isDisabled, loadsOptions, retryCounter, state.open, state.searchQuery]);

  const handleRetryAsync = useCallback((): void => {
    setRetryCounter((prev) => prev + 1);
  }, []);

  const presence = usePresence(state.open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";

  const triggerSelectionFeedback = useCallback((): void => {
    haptics.trigger("selection");
  }, [haptics]);

  const closeDropdown = useCallback((): void => {
    controller.closeDropdown();
  }, [controller]);

  useOutsidePress(containerRef, closeDropdown, state.open);

  const handleToggleOpen = useCallback((): void => {
    // Neither the field nor, in Safari, its button takes the focus from a click, but the list is
    // operated from the button.
    DomInteractionController.focusDomElement(triggerRef.current);
    controller.handleToggleOpen(triggerSelectionFeedback);
  }, [controller, triggerSelectionFeedback]);

  const showsOptions = !isLoading && asyncError === null;
  const trimmedQuery = state.searchQuery.trim();
  const showCreateRow =
    props.creatable === true &&
    trimmedQuery.length > 0 &&
    !isLoading &&
    !effectiveOptions.some(
      (opt) =>
        opt.value.toLowerCase() === trimmedQuery.toLowerCase() ||
        opt.label.toLowerCase() === trimmedQuery.toLowerCase(),
    );

  const handleCreateToken = useCallback((): void => {
    if (!showCreateRow || isDisabled) {
      return;
    }
    onCreateOption?.(trimmedQuery);
    controller.setSearchQuery("");
    triggerSelectionFeedback();
  }, [
    controller,
    isDisabled,
    onCreateOption,
    showCreateRow,
    triggerSelectionFeedback,
    trimmedQuery,
  ]);

  const handleKeyDown = useCallback(
    (event: MultiSelectKeyEvent): void => {
      if (composingRef.current || isComposingKeyEvent(event) || isBrowserShortcut(event)) {
        return;
      }
      if (event.key === "Backspace" && state.searchQuery.length === 0 && state.values.length > 0) {
        const lastValue = state.values.at(-1);
        if (lastValue !== undefined) {
          event.preventDefault();
          if (highlightedChipValue === lastValue) {
            setHighlightedChipValue(null);
            controller.removeChip(lastValue, triggerSelectionFeedback);
          } else {
            setHighlightedChipValue(lastValue);
          }
          return;
        }
      }
      if (highlightedChipValue !== null) {
        setHighlightedChipValue(null);
      }
      if (event.key === "Enter" && showCreateRow && state.filteredOptions.length === 0) {
        event.preventDefault();
        handleCreateToken();
        return;
      }
      const isChoosing = event.key === "Enter" || event.key === " ";
      if (isChoosing && state.open && !showsOptions) {
        event.preventDefault();
        return;
      }
      controller.handleKeyDown(event, triggerSelectionFeedback);
    },
    [
      controller,
      handleCreateToken,
      highlightedChipValue,
      showCreateRow,
      showsOptions,
      state.filteredOptions.length,
      state.open,
      state.searchQuery.length,
      state.values,
      triggerSelectionFeedback,
    ],
  );

  // Keys on the button. Those that operate the list bubble to the handler of the whole control.
  const handleTriggerKeyDown = useCallback(
    (event: MultiSelectKeyEvent): void => {
      const isSpace = event.key === " " && !controller.isTyping();
      if (event.key === "Enter" || isSpace) {
        if (state.open) {
          handleKeyDown(event);
        }
      } else if (OptionTypeaheadController.isCharacter(event)) {
        // With the focus, the search field gets the character that is being typed as well.
        isTypingToSearchRef.current = !state.open;
        DomInteractionController.focusDomElement(searchRef.current);
        controller.handleCharacter(event, triggerSelectionFeedback);
      }
    },
    [controller, handleKeyDown, state.open, triggerSelectionFeedback],
  );

  useLayoutEffect(() => {
    if (state.open && isTypingToSearchRef.current) {
      DomInteractionController.focusDomElement(searchRef.current);
    }
    isTypingToSearchRef.current = false;
  }, [state.open]);

  const handleInnerKeyDown = useCallback(
    (event: MultiSelectKeyEvent): void => {
      // Enter and Space belong to the control that has the focus, such as the button of a chip.
      if (event.key === "Enter" || event.key === " " || isBrowserShortcut(event)) {
        return;
      }
      handleKeyDown(event);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        DomInteractionController.focusDomElement(triggerRef.current);
      }
    },
    [handleKeyDown],
  );

  const activeOption =
    state.open && showsOptions ? state.filteredOptions[state.activeIndex] : undefined;
  const activeOptionId =
    activeOption !== undefined ? `${listboxId}-option-${toIdPart(activeOption.value)}` : undefined;
  const hasDescriptions = useMemo(
    () => state.filteredOptions.some((option) => option.description !== undefined),
    [state.filteredOptions],
  );
  const rowHeight = RowHeightStyleResolver.resolve(
    tokens,
    hasDescriptions ? ["sm", "xs"] : ["sm"],
    "1.5",
  );
  const rowGap = tokens.spacing["0.5"] ?? 2;
  const listHeight = 220;
  const panelPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: state.open,
    inert: isExiting,
    offset: tokens.spacing["1.5"] ?? 6,
    maxHeight: 300,
    zIndex: config.layout.zIndex.dropdown,
  });
  const rows = useOptionWindow({
    containerRef,
    count: state.filteredOptions.length,
    activeIndex: state.activeIndex,
    activeOptionId,
    rowHeight,
    gap: rowGap,
    viewportHeight: listHeight,
  });

  const triggerSurfaceState = controller.deriveTriggerSurfaceState();

  let triggerRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    triggerRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    triggerRadius = 0;
  }
  const isBorderless =
    config.defaults.input.borderless && !isInvalid && !state.triggerFocused && !state.open;

  let triggerTone = tone;
  if (isInvalid) {
    triggerTone = "danger";
  } else if (!state.open) {
    triggerTone = "neutral";
  }
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: triggerTone,
    fill: fieldFill,
  });

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      maxWidth: "100%",
    };
    return { ...base, ...given.outer };
  }, [given.outer]);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const placeholderText = FieldTextStyleResolver.resolve(config.typography.baseSize);

  return (
    <Box
      id={props.id}
      onKeyDown={handleInnerKeyDown}
      ref={containerRef}
      style={wrapperStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={state.triggerFocused}
        radius={triggerRadius}
        ref={props.ref}
        state={triggerSurfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["2.5"] ?? 10,
          paddingBlock: tokens.spacing["1"] ?? 4,
          borderWidth: isBorderless ? 0 : undefined,
          boxSizing: "border-box",
          opacity: isDisabled ? config.interaction.disabledOpacity : 1,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: triggerSurfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={triggerTone}
      >
        <Box
          dataAttributes={NestedEventGuard.PRESS_AREA}
          onClick={handleToggleOpen}
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            flex: 1,
            minWidth: 0,
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
        >
          {state.visibleChips.length === 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: placeholderText.fontSize,
                lineHeight: `${String(placeholderText.lineHeight)}px`,
                color: fieldTokens.foregroundMuted,
              }}
            >
              {props.placeholder ?? "Select options..."}
            </TextPrimitive>
          ) : (
            state.visibleChips.map((opt) => {
              const isChipHighlighted = highlightedChipValue === opt.value;
              return (
                <Box
                  as="span"
                  dataAttributes={isChipHighlighted ? { "data-highlighted": "true" } : undefined}
                  key={opt.value}
                  style={{ display: "inline-flex" }}
                >
                  <SurfaceFrame
                    as="span"
                    distinct
                    emphasis={isChipHighlighted ? "solid" : "soft"}
                    radius={tokens.radii.sm}
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1"] ?? 4,
                      paddingInline: tokens.spacing["1.5"] ?? 6,
                      paddingBlock: tokens.spacing["0.5"] ?? 2,
                      animation: reducedMotion
                        ? undefined
                        : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                    testID={
                      props.testId !== undefined ? `${props.testId}-chip-${opt.value}` : undefined
                    }
                    tier="base"
                    tone={isChipHighlighted ? "danger" : tone}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        fontWeight: FontWeightStyleResolver.resolve(
                          config.typography.weights.medium,
                        ),
                        color: isChipHighlighted
                          ? fieldTokens.ramps.danger.onSolid
                          : fieldTokens.ramps[tone].step11,
                      }}
                    >
                      {opt.label}
                    </TextPrimitive>
                    <Box
                      as="span"
                      onClick={(event) => {
                        event.stopPropagation();
                      }}
                      style={{ display: "inline-flex" }}
                    >
                      <PressablePrimitive
                        ariaLabel={formatMessage(messages.removeItem, { label: opt.label })}
                        disabled={isDisabled}
                        expandHitTarget="end"
                        onKeyDown={(event) => {
                          if (event.key === "Backspace" || event.key === "Delete") {
                            event.preventDefault();
                            event.stopPropagation();
                            controller.removeChip(opt.value, triggerSelectionFeedback);
                          }
                        }}
                        onPress={() => {
                          setHighlightedChipValue(null);
                          controller.removeChip(opt.value, triggerSelectionFeedback);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 0,
                          margin: 0,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          color: isChipHighlighted
                            ? fieldTokens.ramps.danger.onSolid
                            : fieldTokens.ramps[tone].step11,
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-chip-remove-${opt.value}`
                            : undefined
                        }
                        type="button"
                      >
                        <Icon
                          color={
                            isChipHighlighted
                              ? fieldTokens.ramps.danger.onSolid
                              : fieldTokens.ramps[tone].step11
                          }
                          name="x-lg"
                          size="xs"
                        />
                      </PressablePrimitive>
                    </Box>
                  </SurfaceFrame>
                </Box>
              );
            })
          )}

          {state.overflowCount > 0 ? (
            <SurfaceFrame
              as="span"
              distinct
              emphasis="soft"
              radius={tokens.radii.sm}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: tokens.spacing["1.5"] ?? 6,
                paddingBlock: tokens.spacing["0.5"] ?? 2,
              }}
              testID={props.testId !== undefined ? `${props.testId}-overflow` : undefined}
              tier="base"
              tone="neutral"
            >
              <TextPrimitive
                as="span"
                dir="ltr"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: fieldTokens.foregroundMuted,
                }}
              >
                {`+${String(state.overflowCount)}`}
              </TextPrimitive>
            </SurfaceFrame>
          ) : null}
        </Box>

        <PressablePrimitive
          ariaActiveDescendant={activeOptionId}
          ariaControls={presence.isMounted ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaErrorMessage={isInvalid ? formField.errorId : undefined}
          ariaExpanded={state.open}
          ariaHasPopup="listbox"
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={
            props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Toggle options")
          }
          ariaRequired={formField?.required === true ? true : undefined}
          dataAttributes={isInvalid ? { "data-invalid": "true" } : undefined}
          disabled={isDisabled}
          id={formField?.fieldId}
          onBlur={() => {
            setHighlightedChipValue(null);
            controller.handleTriggerBlur();
            formField?.notifyBlur();
          }}
          onFocus={() => {
            controller.handleTriggerFocus(shouldShowFocusRing());
          }}
          onKeyDown={handleTriggerKeyDown}
          onPress={handleToggleOpen}
          ref={triggerRef}
          role="combobox"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: tokens.spacing["1"] ?? 4,
            margin: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            flexShrink: 0,
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          <MotionView
            rotate={state.open ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center" }}
            tier="micro"
          >
            <Icon color={fieldTokens.foregroundMuted} name="chevron-down" size="md" />
          </MotionView>
        </PressablePrimitive>
      </SurfaceFrame>

      {presence.isMounted ? (
        <AnchoredPanel keepsFocus onRequestClose={closeDropdown} position={panelPosition}>
          <SurfaceFrame
            emphasis="soft"
            padding={tokens.spacing["1.5"] ?? 6}
            radius={ComponentTokenOverrideResolver.resolveRadius(
              tokens,
              "popoverRadius",
              tokens.radii.md,
            )}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["1"] ?? 4,
              maxHeight: panelPosition.maxHeight,
              transformOrigin: panelPosition.transformOrigin,
              animation: popoverAnimation,
            }}
            tier="floating"
            tone="neutral"
          >
            {searchable ? (
              <Box
                ref={FieldPressController.observe}
                style={{
                  cursor: "text",
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1.5"] ?? 6,
                  borderWidth: 0,
                  borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size="sm" />
                <TextInputPrimitive
                  {...literalTextInput}
                  ariaActiveDescendant={activeOptionId}
                  ariaLabel={props.searchPlaceholder ?? "Filter options"}
                  enterKeyHint="enter"
                  onChangeText={(nextText) => {
                    setHighlightedChipValue(null);
                    controller.setSearchQuery(nextText);
                  }}
                  onCompositionEnd={() => {
                    composingRef.current = false;
                  }}
                  onCompositionStart={() => {
                    composingRef.current = true;
                  }}
                  onKeyDown={(event) => {
                    if (composingRef.current || isComposingKeyEvent(event)) {
                      return;
                    }
                    event.stopPropagation();
                    if (event.key !== " ") {
                      handleKeyDown(event);
                    }
                  }}
                  placeholder={props.searchPlaceholder ?? messages.searchPlaceholder}
                  ref={searchRef}
                  style={{
                    flex: 1,
                    width: "100%",
                    minWidth: 0,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    outline: "none",
                    color: schemeTokens.foreground,
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={state.searchQuery}
                />
              </Box>
            ) : null}

            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderWidth: 0,
                borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                borderStyle: "solid",
                borderBottomColor: schemeTokens.borderSubtle,
              }}
            >
              <PressablePrimitive
                disabled={isDisabled}
                onPress={() => {
                  controller.selectAll(triggerSelectionFeedback);
                }}
                style={{
                  borderWidth: 0,
                  padding: 0,
                  backgroundColor: "transparent",
                  color: schemeTokens.ramps[tone].step11,
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                }}
                testId={props.testId !== undefined ? `${props.testId}-select-all` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={UiLabelStyleResolver.resolveButton(config)}>
                  {props.selectAllLabel ?? messages.selectAll}
                </TextPrimitive>
              </PressablePrimitive>
              <PressablePrimitive
                disabled={isDisabled}
                onPress={() => {
                  controller.clearAll(triggerSelectionFeedback);
                }}
                style={{
                  borderWidth: 0,
                  padding: 0,
                  backgroundColor: "transparent",
                  color: schemeTokens.foregroundMuted,
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                }}
                testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={UiLabelStyleResolver.resolveButton(config)}>
                  {props.clearLabel ?? messages.clear}
                </TextPrimitive>
              </PressablePrimitive>
            </Box>

            <ScrollViewPrimitive
              onScroll={rows.onScroll}
              ref={rows.scrollRef}
              style={{ flexShrink: 1, minHeight: 0, maxHeight: listHeight, width: "100%" }}
              tabIndex={-1}
            >
              <Box
                ariaLabel={props.ariaLabel ?? "Options"}
                ariaMultiSelectable
                id={listboxId}
                role="listbox"
                style={{ display: "flex", flexDirection: "column", gap: rowGap }}
                testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
              >
                {isLoading ? (
                  <Box
                    style={{
                      paddingInline: tokens.spacing["2.5"] ?? 10,
                      paddingBlock: tokens.spacing["2"] ?? 8,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-loading` : undefined}
                  >
                    {props.loadingSlot ?? (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily,
                          fontSize: tokens.typography.sm.fontSize,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {messages.loading}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {!isLoading && asyncError !== null ? (
                  <Box
                    role="alert"
                    style={{
                      paddingInline: tokens.spacing["2.5"] ?? 10,
                      paddingBlock: tokens.spacing["2"] ?? 8,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-error` : undefined}
                  >
                    {props.errorSlot !== undefined ? (
                      props.errorSlot(asyncError, handleRetryAsync)
                    ) : (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily,
                          fontSize: tokens.typography.sm.fontSize,
                          color: schemeTokens.ramps.danger.step11,
                        }}
                      >
                        {asyncError instanceof Error
                          ? asyncError.message
                          : "Failed to load options"}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {showsOptions && state.filteredOptions.length === 0 && !showCreateRow ? (
                  <Box testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}>
                    {props.emptySlot ?? (
                      <TextPrimitive
                        as="span"
                        style={{
                          paddingInline: tokens.spacing["2.5"] ?? 10,
                          paddingBlock: tokens.spacing["2"] ?? 8,
                          fontFamily,
                          fontSize: tokens.typography.sm.fontSize,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {props.emptyText ?? messages.noResults}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {showsOptions && rows.spaceBefore > 0 ? (
                  <Box ariaHidden style={{ height: rows.spaceBefore, flexShrink: 0 }} />
                ) : null}

                {showsOptions
                  ? rows.indices.map((idx) => {
                      const option = state.filteredOptions[idx];
                      if (option === undefined) {
                        return null;
                      }
                      const isSelected = state.values.includes(option.value);
                      const isItemDisabled = isDisabled || option.disabled === true;
                      const isHighlighted = idx === state.activeIndex;
                      let optionBg = "transparent";
                      if (isHighlighted) {
                        optionBg = TonalFillResolver.resolve(schemeTokens, "medium");
                      } else if (isSelected) {
                        optionBg = TonalFillResolver.resolve(schemeTokens);
                      }

                      return (
                        <PressablePrimitive
                          ariaSelected={isSelected}
                          disabled={isItemDisabled}
                          id={`${listboxId}-option-${toIdPart(option.value)}`}
                          key={option.value}
                          onHoverIn={() => {
                            controller.setActiveIndex(idx, isItemDisabled);
                          }}
                          onPress={() => {
                            controller.toggleOption(
                              option.value,
                              option.disabled,
                              triggerSelectionFeedback,
                            );
                          }}
                          role="option"
                          style={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: tokens.spacing["2"] ?? 8,
                            paddingInline: tokens.spacing["2.5"] ?? 10,
                            paddingBlock: tokens.spacing["1.5"] ?? 6,
                            borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                              tokens,
                              "popoverRadius",
                              tokens.radii.md,
                              tokens.spacing["1.5"] ?? 6,
                            ),
                            borderWidth: 0,
                            boxSizing: "border-box",
                            height: rows.isWindowed ? rowHeight : undefined,
                            flexShrink: 0,
                            backgroundColor: optionBg,
                            opacity: isItemDisabled ? config.interaction.disabledOpacity : 1,
                            textAlign: "start",
                            width: "100%",
                            transition: reducedMotion
                              ? undefined
                              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                          tabIndex={-1}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-option-${option.value}`
                              : undefined
                          }
                          type="button"
                        >
                          <Box
                            as="span"
                            style={{ display: "flex", flexDirection: "column", minWidth: 0 }}
                          >
                            <TextPrimitive
                              as="span"
                              numberOfLines={rows.isWindowed ? 1 : undefined}
                              style={{
                                fontFamily,
                                fontSize: tokens.typography.sm.fontSize,
                                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                                fontWeight: FontWeightStyleResolver.resolve(
                                  isSelected
                                    ? config.typography.weights.semibold
                                    : config.typography.weights.regular,
                                ),
                                color: schemeTokens.foreground,
                              }}
                            >
                              {option.label}
                            </TextPrimitive>
                            {option.description !== undefined ? (
                              <TextPrimitive
                                as="span"
                                numberOfLines={rows.isWindowed ? 1 : undefined}
                                style={{
                                  fontFamily,
                                  fontSize: tokens.typography.xs.fontSize,
                                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                                  color: schemeTokens.foregroundMuted,
                                }}
                              >
                                {option.description}
                              </TextPrimitive>
                            ) : null}
                          </Box>
                          {isSelected ? (
                            <Icon
                              color={schemeTokens.ramps[tone].step11}
                              name="check-lg"
                              size="sm"
                            />
                          ) : null}
                        </PressablePrimitive>
                      );
                    })
                  : null}

                {showsOptions && rows.spaceAfter > 0 ? (
                  <Box ariaHidden style={{ height: rows.spaceAfter, flexShrink: 0 }} />
                ) : null}

                {showCreateRow ? (
                  <PressablePrimitive
                    ariaSelected={false}
                    onPress={handleCreateToken}
                    role="option"
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1.5"] ?? 6,
                      paddingInline: tokens.spacing["2.5"] ?? 10,
                      paddingBlock: tokens.spacing["1.5"] ?? 6,
                      borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                        tokens,
                        "popoverRadius",
                        tokens.radii.md,
                        tokens.spacing["1.5"] ?? 6,
                      ),
                      borderWidth: 0,
                      backgroundColor: "transparent",
                      color: schemeTokens.ramps[tone].step11,
                      cursor: "pointer",
                      width: "100%",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-create` : undefined}
                    type="button"
                  >
                    <Icon name="plus-lg" size="sm" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.ramps[tone].step11,
                      }}
                    >
                      {`Create "${trimmedQuery}"`}
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}
              </Box>
            </ScrollViewPrimitive>
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
      {props.style?.minWidth === undefined ? (
        <MinimumWidth width={TextScaleResolver.resolveRoom(tokens, 240)} />
      ) : null}
    </Box>
  );
}
