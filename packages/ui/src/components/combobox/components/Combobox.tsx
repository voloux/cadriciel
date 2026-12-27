import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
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
import { useOptionWindow } from "../../../hooks/use-option-window/index.js";
import {
  AnchoredPanel,
  ComponentTokenOverrideResolver,
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  RowHeightStyleResolver,
  toIdPart,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { ComboboxController } from "../controllers/combobox_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ComboboxKeyEvent } from "../types/combobox_key_event.js";
import type { ComboboxOption } from "../types/combobox_option.js";
import type { ComboboxProps } from "../types/combobox_props.js";
import type { ComboboxState } from "../types/combobox_state.js";

export function Combobox(props: ComboboxProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const generatedId = useId();
  const containerRef = useRef<unknown>(null);
  const inputRef = useRef<unknown>(null);
  const composingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const [asyncOptions, setAsyncOptions] = useState<readonly ComboboxOption[] | null>(null);
  const [asyncQuery, setAsyncQuery] = useState<string | undefined>(undefined);
  const [asyncLoading, setAsyncLoading] = useState(false);
  const [asyncError, setAsyncError] = useState<unknown>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const fieldInputId = formField?.fieldId;
  const rootId =
    props.id ??
    (fieldInputId !== undefined ? `${fieldInputId}-root` : `voloux-combobox-${generatedId}`);
  const listboxId = `${rootId}-listbox`;

  const effectiveOptions = asyncOptions ?? props.options;
  const isControlled = props.value !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isLoading = props.loading === true || asyncLoading;
  const isCreatable = props.creatable === true;
  const debounceMs = Math.max(0, props.debounceMs ?? 180);
  const emphasis = config.defaults.input.emphasis;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputRadius = InputSurfaceStyleResolver.resolveRadius(
    tokens,
    props.shape ?? config.defaults.input.shape,
    false,
    props.shape !== undefined,
  );

  const { onCreateOption, onLoadOptions } = props;
  const onChange = useFormFieldChange(props.onChange);

  const [state, controller] = useMvcController<ComboboxState, ComboboxController>(
    () =>
      new ComboboxController({
        options: effectiveOptions,
        initialValue: props.value ?? props.defaultValue,
        controlled: isControlled,
        disabled: isDisabled,
        invalid: isInvalid,
        loading: isLoading,
        creatable: isCreatable,
      }),
    (instance) => {
      instance.syncOptions({
        options: effectiveOptions,
        unlistedOptions: props.options,
        searchedQuery: asyncQuery,
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        invalid: isInvalid,
        loading: isLoading,
        failed: asyncError !== null,
        creatable: isCreatable,
        onChange,
        onCreateOption,
      });
    },
  );
  useFormFieldValue(state.value);

  // Apps often pass a new function with each render, which is no reason to load again.
  const onLoadOptionsRef = useRef(onLoadOptions);
  useEffect(() => {
    onLoadOptionsRef.current = onLoadOptions;
  }, [onLoadOptions]);
  const loadsOptions = onLoadOptions !== undefined;
  const searchText = controller.getSearchText();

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
          const loaded = await onLoadOptionsRef.current?.(searchText, abortController.signal);
          if (loaded !== undefined && !abortController.signal.aborted) {
            setAsyncOptions(loaded);
            setAsyncQuery(searchText);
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
  }, [debounceMs, isDisabled, loadsOptions, retryCounter, searchText, state.open]);

  const handleRetryAsync = useCallback((): void => {
    setRetryCounter((prev) => prev + 1);
  }, []);

  const presence = usePresence(state.open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const isBorderless = config.defaults.input.borderless && !isInvalid && !state.focused;

  const triggerSelectionFeedback = useCallback((): void => {
    haptics.trigger("selection");
  }, [haptics]);

  const closeDropdown = useCallback((): void => {
    controller.closeDropdown();
  }, [controller]);

  useOutsidePress(containerRef, closeDropdown, state.open);

  const { ref: forwardedRef } = props;
  const assignRootRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const activeOptionId = useMemo(() => {
    if (!state.open || state.clampedActiveIndex < 0) {
      return undefined;
    }
    if (state.clampedActiveIndex < state.filteredOptions.length) {
      const activeOption = state.filteredOptions[state.clampedActiveIndex];
      return activeOption !== undefined
        ? `${rootId}-option-${toIdPart(activeOption.value)}`
        : undefined;
    }
    if (state.showCreateRow) {
      return `${rootId}-create-option`;
    }
    return undefined;
  }, [state.open, state.clampedActiveIndex, state.filteredOptions, rootId, state.showCreateRow]);

  const handleChangeText = useCallback(
    (nextText: string): void => {
      controller.handleChangeText(nextText);
    },
    [controller],
  );

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur(inputRef.current);
    formField?.notifyBlur();
  }, [controller, formField]);

  const handleToggleOpen = useCallback((): void => {
    controller.handleToggleOpen(inputRef.current);
  }, [controller]);

  const handleKeyDown = useCallback(
    (event: ComboboxKeyEvent): void => {
      if (composingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      controller.handleKeyDown(event, triggerSelectionFeedback);
    },
    [controller, triggerSelectionFeedback],
  );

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
  const panelPadding = tokens.spacing["1"] ?? 4;
  const panelPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: state.open,
    inert: isExiting,
    offset: tokens.spacing["1.5"] ?? 6,
    maxHeight: 240,
    zIndex: config.layout.zIndex.dropdown,
  });
  const listHeight = panelPosition.maxHeight - panelPadding * 2;
  const rows = useOptionWindow({
    containerRef,
    count: state.filteredOptions.length,
    activeIndex: state.clampedActiveIndex,
    activeOptionId: presence.isMounted ? activeOptionId : undefined,
    rowHeight,
    gap: rowGap,
    viewportHeight: listHeight,
  });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const optionRowStyle: PrimitiveStyle = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing["2"] ?? 8,
    paddingBlock: tokens.spacing["1.5"] ?? 6,
    paddingInline: tokens.spacing["2.5"] ?? 10,
    boxSizing: "border-box",
    borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
      tokens,
      "popoverRadius",
      tokens.radii.md,
      panelPadding,
    ),
    borderWidth: 0,
    width: "100%",
    transition: reducedMotion
      ? undefined
      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
  };
  const noteStyle: PrimitiveStyle = {
    paddingBlock: tokens.spacing["2"] ?? 8,
    paddingInline: tokens.spacing["2.5"] ?? 10,
  };
  const labelStyle: PrimitiveStyle = {
    fontFamily,
    fontSize: tokens.typography.sm.fontSize,
    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
  };

  const inputSurfaceState = controller.deriveInputSurfaceState();

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  const paddingInline = tokens.spacing["2.5"] ?? 10;

  return (
    <Box
      id={rootId}
      ref={assignRootRef}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        fontFamily,
        ...given.outer,
      }}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={state.focused}
        radius={inputRadius}
        ref={FieldPressController.observe}
        state={inputSurfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline,
          gap: tokens.spacing["2"] ?? 8,
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          cursor: isDisabled ? undefined : "text",
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: inputSurfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          {...literalTextInput}
          ariaActiveDescendant={activeOptionId}
          ariaControls={presence.isMounted ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaErrorMessage={isInvalid ? formField.errorId : undefined}
          ariaExpanded={state.open}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Combobox")}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          enterKeyHint="done"
          id={fieldInputId}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder ?? "Search options..."}
          ref={inputRef}
          role="combobox"
          style={{
            flex: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: fieldTokens.foreground,
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            paddingBlock: tokens.spacing["1.5"] ?? 6,
            ...FieldReachStyleResolver.resolve({ start: paddingInline, own: 2 }),
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={state.query}
        />
        <PressablePrimitive
          ariaExpanded={state.open}
          ariaLabel={state.open ? "Collapse options" : "Expand options"}
          disabled={isDisabled}
          onPress={handleToggleOpen}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: TextScaleResolver.resolveRoom(tokens, 24),
            height: TextScaleResolver.resolveRoom(tokens, 24),
            padding: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            color: fieldTokens.foregroundMuted,
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <MotionView
            rotate={state.open ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center" }}
            tier="micro"
          >
            <Icon name="chevron-down" size="sm" />
          </MotionView>
        </PressablePrimitive>
      </SurfaceFrame>

      {presence.isMounted ? (
        <AnchoredPanel passive position={panelPosition}>
          <SurfaceFrame
            emphasis="soft"
            radius={ComponentTokenOverrideResolver.resolveRadius(
              tokens,
              "popoverRadius",
              tokens.radii.md,
            )}
            style={{
              padding: panelPadding,
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
              transformOrigin: panelPosition.transformOrigin,
              animation: popoverAnimation,
            }}
            tier="floating"
            tone="neutral"
          >
            <ScrollViewPrimitive
              onScroll={rows.onScroll}
              ref={rows.scrollRef}
              style={{ maxHeight: listHeight, width: "100%" }}
              tabIndex={-1}
            >
              <Box
                ariaLabel={props.ariaLabel ?? "Options"}
                id={listboxId}
                role="listbox"
                style={{ display: "flex", flexDirection: "column", gap: rowGap }}
                testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
              >
                {isLoading ? (
                  <Box
                    style={{ ...noteStyle, color: schemeTokens.foregroundMuted }}
                    testId={props.testId !== undefined ? `${props.testId}-loading` : undefined}
                  >
                    {props.loadingSlot ?? (
                      <TextPrimitive
                        as="span"
                        style={{ ...labelStyle, color: schemeTokens.foregroundMuted }}
                      >
                        {messages.loading}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {!isLoading && asyncError !== null ? (
                  <Box
                    role="alert"
                    style={noteStyle}
                    testId={props.testId !== undefined ? `${props.testId}-error` : undefined}
                  >
                    {props.errorSlot !== undefined ? (
                      props.errorSlot(asyncError, handleRetryAsync)
                    ) : (
                      <TextPrimitive
                        as="span"
                        style={{ ...labelStyle, color: schemeTokens.ramps.danger.step11 }}
                      >
                        {asyncError instanceof Error
                          ? asyncError.message
                          : "Failed to load options"}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {!isLoading &&
                asyncError === null &&
                state.filteredOptions.length === 0 &&
                !state.showCreateRow ? (
                  <Box
                    style={noteStyle}
                    testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
                  >
                    {props.emptySlot ?? (
                      <TextPrimitive
                        as="span"
                        style={{ ...labelStyle, color: schemeTokens.foregroundMuted }}
                      >
                        {props.emptyMessage ?? messages.noResults}
                      </TextPrimitive>
                    )}
                  </Box>
                ) : null}

                {!isLoading && asyncError === null && rows.spaceBefore > 0 ? (
                  <Box ariaHidden style={{ height: rows.spaceBefore, flexShrink: 0 }} />
                ) : null}

                {!isLoading && asyncError === null
                  ? rows.indices.map((optionIdx) => {
                      const option = state.filteredOptions[optionIdx];
                      if (option === undefined) {
                        return null;
                      }
                      const isSelected = state.value === option.value;
                      const isActive = optionIdx === state.clampedActiveIndex;
                      const optionId = `${rootId}-option-${toIdPart(option.value)}`;
                      const backgroundColor = ComboboxController.resolveOptionBackground(
                        isActive,
                        isSelected,
                        TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
                        TonalFillResolver.resolve(schemeTokens),
                      );

                      return (
                        <PressablePrimitive
                          ariaSelected={isSelected}
                          disabled={option.disabled === true}
                          id={optionId}
                          key={option.value}
                          onHoverIn={() => {
                            controller.setActiveIndex(optionIdx);
                          }}
                          onPress={() => {
                            controller.selectOption(option, triggerSelectionFeedback);
                          }}
                          role="option"
                          style={{
                            ...optionRowStyle,
                            justifyContent: "space-between",
                            height: rows.isWindowed ? rowHeight : undefined,
                            flexShrink: 0,
                            backgroundColor,
                            color: schemeTokens.foreground,
                            opacity:
                              option.disabled === true ? config.interaction.disabledOpacity : 1,
                            cursor: option.disabled === true ? "not-allowed" : "pointer",
                            textAlign: "start",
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
                                ...labelStyle,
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
                                  ...labelStyle,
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
                              color={schemeTokens.ramps.brand.step11}
                              name="check-lg"
                              size="sm"
                            />
                          ) : null}
                        </PressablePrimitive>
                      );
                    })
                  : null}

                {!isLoading && asyncError === null && rows.spaceAfter > 0 ? (
                  <Box ariaHidden style={{ height: rows.spaceAfter, flexShrink: 0 }} />
                ) : null}

                {state.showCreateRow ? (
                  <PressablePrimitive
                    ariaSelected={false}
                    id={`${rootId}-create-option`}
                    onHoverIn={() => {
                      controller.setActiveIndex(state.filteredOptions.length);
                    }}
                    onPress={() => {
                      controller.triggerCreate(triggerSelectionFeedback);
                    }}
                    role="option"
                    tabIndex={-1}
                    style={{
                      ...optionRowStyle,
                      flexShrink: 0,
                      backgroundColor:
                        state.clampedActiveIndex === state.filteredOptions.length
                          ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                          : "transparent",
                      color: schemeTokens.ramps.brand.step11,
                      cursor: "pointer",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-create` : undefined}
                    type="button"
                  >
                    <Icon name="plus-lg" size="sm" />
                    <TextPrimitive
                      as="span"
                      style={{
                        ...labelStyle,
                        fontWeight: FontWeightStyleResolver.resolve(
                          config.typography.weights.medium,
                        ),
                        color: schemeTokens.ramps.brand.step11,
                      }}
                    >
                      {`Create "${state.trimmedQuery}"`}
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}
              </Box>
            </ScrollViewPrimitive>
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
