import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { isComposingKeyEvent, useMvcController, ViewportWindowController } from "@voloux/ui/core";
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
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import {
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { ComboboxController } from "../controllers/combobox_controller.js";

import type { ReactElement } from "react";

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
  const [asyncLoading, setAsyncLoading] = useState(false);
  const [asyncError, setAsyncError] = useState<unknown>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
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
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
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

  const { onChange, onCreateOption, onLoadOptions } = props;

  const handleSelectedChange = useCallback(
    (nextValue: string): void => {
      onChange?.(nextValue);
      formField?.notifyChange();
    },
    [formField, onChange],
  );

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
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        invalid: isInvalid,
        loading: isLoading,
        creatable: isCreatable,
        onChange: handleSelectedChange,
        onCreateOption,
      });
    },
  );

  useEffect(() => {
    if (onLoadOptions === undefined || !state.open || isDisabled) {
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
          const loaded = await onLoadOptions(state.query, abortController.signal);
          if (!abortController.signal.aborted) {
            setAsyncOptions(loaded);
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
  }, [debounceMs, isDisabled, onLoadOptions, retryCounter, state.open, state.query]);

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
      return activeOption !== undefined ? `${rootId}-option-${activeOption.value}` : undefined;
    }
    if (state.showCreateRow) {
      return `${rootId}-create-option`;
    }
    return undefined;
  }, [state.open, state.clampedActiveIndex, state.filteredOptions, rootId, state.showCreateRow]);

  const handleChangeText = useCallback(
    (nextText: string): void => {
      controller.handleChangeText(nextText, containerRef.current);
    },
    [controller],
  );

  const handleFocus = useCallback((): void => {
    controller.handleFocus(containerRef.current);
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const handleToggleOpen = useCallback((): void => {
    controller.handleToggleOpen(containerRef.current, inputRef.current);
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

  const shouldVirtualize = state.filteredOptions.length > 50;
  const virtualRowHeight = 36;
  const virtualWindow = useMemo(() => {
    if (!shouldVirtualize) {
      return null;
    }
    return ViewportWindowController.createVirtualWindow({
      totalCount: state.filteredOptions.length,
      itemHeight: virtualRowHeight,
      viewportHeight: 232,
      scrollTop,
      overscan: 4,
    });
  }, [scrollTop, shouldVirtualize, state.filteredOptions.length]);

  const visibleOptions = useMemo(() => {
    if (virtualWindow !== null) {
      return virtualWindow.items.map((item) => ({
        option: state.filteredOptions[item.index],
        optionIdx: item.index,
      }));
    }
    return state.filteredOptions.map((option, optionIdx) => ({ option, optionIdx }));
  }, [state.filteredOptions, virtualWindow]);

  const floatingPosition = useFloatingPosition({
    open: state.open,
    anchorRect: state.anchorRect,
    floatingRect: {
      x: 0,
      y: 0,
      width: state.anchorRect.width > 0 ? state.anchorRect.width : 240,
      height: 240,
    },
    placement: "bottom-start",
    offset: 6,
  });
  const openUpward = floatingPosition.placement.startsWith("top");
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputSurfaceState = controller.deriveInputSurfaceState();

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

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
        ...props.style,
      }}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={state.focused}
        radius={inputRadius}
        state={inputSurfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: 10,
          gap: 8,
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: inputSurfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaActiveDescendant={activeOptionId}
          ariaControls={presence.isMounted ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaErrorMessage={isInvalid ? formField.errorId : undefined}
          ariaExpanded={state.open}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Combobox")}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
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
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: fieldTokens.foreground,
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            paddingBlock: 6,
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
            width: 24,
            height: 24,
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
            <Icon name="chevron-down" size={14} />
          </MotionView>
        </PressablePrimitive>
      </SurfaceFrame>

      {presence.isMounted ? (
        <SurfaceFrame
          emphasis="soft"
          radius={ComponentTokenOverrideResolver.resolveRadius(
            tokens,
            "popoverRadius",
            tokens.radii.md,
          )}
          style={{
            position: "absolute",
            ...(openUpward ? { bottom: "100%", marginBottom: 6 } : { top: "100%", marginTop: 6 }),
            left: 0,
            right: 0,
            zIndex: config.layout.zIndex.dropdown,
            padding: 4,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            maxHeight: 240,
            overflowY: "auto",
            boxSizing: "border-box",
            transformOrigin: openUpward ? "bottom center" : "top center",
            animation: popoverAnimation,
          }}
          tier="floating"
          tone="neutral"
        >
          <ScrollViewPrimitive
            onScroll={
              shouldVirtualize
                ? (metrics) => {
                    setScrollTop(metrics.offsetY);
                  }
                : undefined
            }
            style={{ maxHeight: 232, width: "100%" }}
            tabIndex={-1}
          >
            <Box
              ariaLabel={props.ariaLabel ?? "Options"}
              id={listboxId}
              role="listbox"
              style={{ display: "flex", flexDirection: "column", gap: 2 }}
              testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
            >
              {isLoading ? (
                <Box
                  style={{
                    paddingBlock: 8,
                    paddingInline: 10,
                    color: schemeTokens.foregroundMuted,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-loading` : undefined}
                >
                  {props.loadingSlot ?? (
                    <TextPrimitive
                      as="span"
                      style={{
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
                  style={{ paddingBlock: 8, paddingInline: 10 }}
                  testId={props.testId !== undefined ? `${props.testId}-error` : undefined}
                >
                  {props.errorSlot !== undefined ? (
                    props.errorSlot(asyncError, handleRetryAsync)
                  ) : (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.ramps.danger.step11,
                      }}
                    >
                      {asyncError instanceof Error ? asyncError.message : "Failed to load options"}
                    </TextPrimitive>
                  )}
                </Box>
              ) : null}

              {!isLoading &&
              asyncError === null &&
              state.filteredOptions.length === 0 &&
              !state.showCreateRow ? (
                <Box
                  style={{ paddingBlock: 8, paddingInline: 10 }}
                  testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
                >
                  {props.emptySlot ?? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {props.emptyMessage ?? messages.noResults}
                    </TextPrimitive>
                  )}
                </Box>
              ) : null}

              {!isLoading &&
              asyncError === null &&
              virtualWindow !== null &&
              virtualWindow.offsetTop > 0 ? (
                <Box ariaHidden style={{ height: virtualWindow.offsetTop, flexShrink: 0 }} />
              ) : null}

              {!isLoading && asyncError === null
                ? visibleOptions.map(({ option, optionIdx }) => {
                    if (option === undefined) {
                      return null;
                    }
                    const isSelected = state.value === option.value;
                    const isActive = optionIdx === state.clampedActiveIndex;
                    const optionId = `${rootId}-option-${option.value}`;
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
                          display: "flex",
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          paddingBlock: 7,
                          paddingInline: 10,
                          borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                            tokens,
                            "popoverRadius",
                            tokens.radii.md,
                            4,
                          ),
                          borderWidth: 0,
                          backgroundColor,
                          color: schemeTokens.foreground,
                          opacity:
                            option.disabled === true ? config.interaction.disabledOpacity : 1,
                          cursor: option.disabled === true ? "not-allowed" : "pointer",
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
                        <Box as="span" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <TextPrimitive
                            as="span"
                            style={{
                              fontSize: tokens.typography.sm.fontSize,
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
                              style={{
                                fontSize: tokens.typography.xs.fontSize,
                                color: schemeTokens.foregroundMuted,
                              }}
                            >
                              {option.description}
                            </TextPrimitive>
                          ) : null}
                        </Box>
                        {isSelected ? (
                          <Icon color={schemeTokens.ramps.brand.step11} name="check-lg" size={14} />
                        ) : null}
                      </PressablePrimitive>
                    );
                  })
                : null}

              {!isLoading &&
              asyncError === null &&
              virtualWindow !== null &&
              virtualWindow.endIndex < state.filteredOptions.length - 1 ? (
                <Box
                  ariaHidden
                  style={{
                    height: Math.max(
                      0,
                      virtualWindow.totalHeight - (virtualWindow.endIndex + 1) * virtualRowHeight,
                    ),
                    flexShrink: 0,
                  }}
                />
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
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingBlock: 7,
                    paddingInline: 10,
                    borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                      tokens,
                      "popoverRadius",
                      tokens.radii.md,
                      4,
                    ),
                    borderWidth: 0,
                    backgroundColor:
                      state.clampedActiveIndex === state.filteredOptions.length
                        ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                        : "transparent",
                    color: schemeTokens.ramps.brand.step11,
                    cursor: "pointer",
                    width: "100%",
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-create` : undefined}
                  type="button"
                >
                  <Icon name="plus-lg" size={14} />
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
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
      ) : null}
    </Box>
  );
}
