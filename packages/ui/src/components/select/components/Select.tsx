import { useCallback, useContext, useId, useMemo, useRef } from "react";

import { isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  IconController,
  NativeSelectPrimitive,
  PressablePrimitive,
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

import { useActiveOptionScroll } from "../../../hooks/use-active-option-scroll/index.js";
import { useAdaptivePresentation } from "../../../hooks/use-adaptive-presentation/index.js";
import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useOpeningPress } from "../../../hooks/use-opening-press/index.js";
import {
  AdaptivePresentationController,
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
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
  toIdPart,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { SelectController } from "../controllers/select_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SelectKeyEvent } from "../types/select_key_event.js";
import type { SelectProps } from "../types/select_props.js";
import type { SelectState } from "../types/select_state.js";

export function Select<TValue extends string = string>(props: SelectProps<TValue>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const presentation = useAdaptivePresentation();
  const isNativeSheet = presentation === "native-style";

  const listboxId = useId();
  const containerRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const openingPress = useOpeningPress();
  const searchRef = useRef<unknown>(null);
  const searchComposingRef = useRef(false);

  const isControlled = props.value !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const searchable = props.searchable === true;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const { onChange, options: propOptions } = props;

  const handleSelectedChange = useFormFieldChange((nextValue: string): void => {
    if (onChange === undefined) {
      return;
    }
    for (const entry of propOptions) {
      if ("options" in entry) {
        const matched = entry.options.find((opt) => opt.value === nextValue);
        if (matched !== undefined) {
          onChange(matched.value);
          break;
        }
      } else if (entry.value === nextValue) {
        onChange(entry.value);
        break;
      }
    }
  });

  const [state, controller] = useMvcController<SelectState, SelectController>(
    () =>
      new SelectController({
        options: props.options,
        initialValue: props.value ?? props.defaultValue,
        controlled: isControlled,
        disabled: isDisabled,
        invalid: isInvalid,
        searchable,
      }),
    (instance) => {
      instance.syncOptions({
        options: props.options,
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        invalid: isInvalid,
        searchable,
        onChange: handleSelectedChange,
      });
    },
  );
  useFormFieldValue(state.selectedValue);

  const presence = usePresence(state.open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";

  const triggerSelectionFeedback = useCallback((): void => {
    haptics.trigger("selection");
  }, [haptics]);

  const closeDropdown = useCallback((): void => {
    controller.closeDropdown();
  }, [controller]);

  useOutsidePress(containerRef, closeDropdown, state.open);

  const { ref: forwardedRef } = props;
  const assignTriggerRef = useCallback(
    (node: unknown): void => {
      triggerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const handleToggleOpen = useCallback((): void => {
    // Safari does not focus a button that is clicked, but the list is operated from it.
    DomInteractionController.focusDomElement(triggerRef.current);
    if (!openingPress.consumeClick()) {
      controller.handleToggleOpen(triggerSelectionFeedback);
    }
  }, [controller, openingPress, triggerSelectionFeedback]);

  const handleTriggerPointerDown = useCallback(
    (event: {
      readonly button?: number | undefined;
      readonly pointerId?: number | undefined;
      readonly pointerType?: string | undefined;
    }): void => {
      if (
        !config.interaction.menuOpenOnPointerDown ||
        isDisabled ||
        state.open ||
        event.pointerType === "touch" ||
        (event.button !== undefined && event.button !== 0)
      ) {
        return;
      }
      openingPress.begin({ pointer: event, triggerNode: containerRef.current });
      controller.handleToggleOpen(triggerSelectionFeedback);
    },
    [
      config.interaction.menuOpenOnPointerDown,
      controller,
      isDisabled,
      openingPress,
      state.open,
      triggerSelectionFeedback,
    ],
  );

  const handleKeyDown = useCallback(
    (event: SelectKeyEvent): void => {
      const isCharacter = event.key !== " " && OptionTypeaheadController.isCharacter(event);
      if (searchable && state.open && isCharacter) {
        // With the focus, the search field gets the character that is being typed as well.
        DomInteractionController.focusDomElement(searchRef.current);
        return;
      }
      controller.handleKeyDown(event, {
        triggerNode: triggerRef.current,
        onSelectionFeedback: triggerSelectionFeedback,
      });
    },
    [controller, searchable, state.open, triggerSelectionFeedback],
  );

  const handleSearchChange = useCallback(
    (nextText: string): void => {
      controller.handleSearchChange(nextText);
    },
    [controller],
  );

  const handleSearchKeyDown = useCallback(
    (event: SelectKeyEvent): void => {
      if (searchComposingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      controller.handleSearchKeyDown(event, triggerRef.current, triggerSelectionFeedback);
    },
    [controller, triggerSelectionFeedback],
  );

  const panelPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: state.open,
    inert: isExiting,
    sheet: isNativeSheet,
    offset: tokens.spacing["1.5"] ?? 6,
    maxHeight: 280,
    zIndex: config.layout.zIndex.dropdown,
  });

  const controlHeight = tokens.controlHeights[size];
  const fieldText = FieldTextStyleResolver.resolve(config.typography.baseSize, size);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const triggerPaddingBySize: Readonly<Record<"sm" | "md" | "lg", number>> = {
    sm: tokens.spacing["2.5"] ?? 10,
    md: tokens.spacing["3"] ?? 12,
    lg: tokens.spacing["3.5"] ?? 14,
  };
  const triggerRadiusBySize: Readonly<Record<"sm" | "md" | "lg", number>> = {
    sm: tokens.radii.sm,
    md: tokens.radii.md,
    lg: tokens.radii.lg,
  };
  const triggerPaddingInline = triggerPaddingBySize[size];
  const resolvedInputShape = props.shape ?? config.defaults.input.shape;
  let triggerRadius = triggerRadiusBySize[size];
  if (resolvedInputShape === "pill") {
    triggerRadius = tokens.radii.full;
  } else if (resolvedInputShape === "sharp") {
    triggerRadius = 0;
  }
  if (props.shape === undefined) {
    triggerRadius = ComponentTokenOverrideResolver.parseRadiusToken(
      config.defaults.tokens.inputRadius,
      triggerRadius,
    );
  }

  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      maxWidth: "100%",
    };
    return { ...base, ...given.outer };
  }, [given.outer]);

  const minimumWidth =
    props.style?.minWidth === undefined ? (
      <MinimumWidth width={TextScaleResolver.resolveRoom(tokens, 200)} />
    ) : null;

  const triggerSurfaceState = controller.deriveTriggerSurfaceState();
  const isBorderless =
    config.defaults.input.borderless && !isInvalid && !state.triggerFocused && !state.open;

  let triggerTone = tone;
  if (isInvalid) {
    triggerTone = "danger";
  } else if (!state.open) {
    triggerTone = "neutral";
  }
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: triggerTone,
    fill: fieldFill,
  });

  const arrow = <Icon color={fieldTokens.foregroundMuted} name="chevron-down" size="md" />;
  const arrowSize = IconController.resolveSize("md", IconController.DEFAULT_SIZE, tokens);

  let dropdownAnimation: string | undefined;
  if (!reducedMotion) {
    if (isExiting) {
      dropdownAnimation = isNativeSheet
        ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    } else {
      dropdownAnimation = isNativeSheet
        ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
  }

  const activeOptionId = useMemo((): string | undefined => {
    if (!state.open || state.activeIndex < 0) {
      return undefined;
    }
    const activeItem = state.visibleOptions[state.activeIndex];
    return activeItem !== undefined
      ? `${listboxId}-option-${toIdPart(activeItem.option.value)}`
      : undefined;
  }, [listboxId, state.activeIndex, state.open, state.visibleOptions]);

  useActiveOptionScroll({ containerRef, activeOptionId });

  const nativeOptions = useMemo(
    () =>
      state.allFlatOptions.map((item) => ({
        value: item.option.value,
        label: item.option.label,
        disabled: item.option.disabled,
        group: item.groupLabel,
      })),
    [state.allFlatOptions],
  );

  const placeholder = props.placeholder ?? `${messages.select}...`;
  // React Native has no select element of its own.
  const usesNativeSelect =
    (props.nativeProgressive ?? config.defaults.select.nativeProgressive) &&
    !searchable &&
    AdaptivePresentationController.getClientPlatformKindSnapshot() !== "native";

  if (usesNativeSelect) {
    return (
      <Box
        id={props.id}
        onPointerEnter={() => {
          controller.handleTriggerHoverIn();
        }}
        onPointerLeave={() => {
          controller.handleTriggerHoverOut();
        }}
        ref={containerRef}
        style={wrapperStyle}
        testId={props.testId}
      >
        <SurfaceFrame
          as="span"
          emphasis={emphasis}
          fill={fieldFill}
          focused={state.triggerFocused}
          invalid={isInvalid}
          radius={triggerRadius}
          state={triggerSurfaceState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            minHeight: controlHeight,
            width: "100%",
            boxSizing: "border-box",
            borderWidth: isBorderless ? 0 : undefined,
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
          <NativeSelectPrimitive
            ariaDescribedBy={formField?.describedBy}
            ariaErrorMessage={isInvalid ? formField.errorId : undefined}
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel}
            ariaLabelledBy={props.ariaLabel === undefined ? formField?.labelId : undefined}
            dataAttributes={{ "data-vx-select-arrow": "none" }}
            disabled={isDisabled}
            id={formField?.fieldId}
            name={props.name}
            onBlur={() => {
              controller.handleTriggerBlur();
              formField?.notifyBlur();
            }}
            onChangeValue={(nextVal) => {
              controller.commitSelection(
                nextVal,
                false,
                triggerRef.current,
                triggerSelectionFeedback,
              );
            }}
            onFocus={() => {
              controller.handleTriggerFocus(shouldShowFocusRing());
            }}
            options={nativeOptions}
            placeholder={placeholder}
            ref={assignTriggerRef}
            required={formField?.required === true ? true : undefined}
            style={{
              alignSelf: "stretch",
              alignItems: "center",
              width: "100%",
              paddingBlock: 0,
              paddingInlineStart: triggerPaddingInline,
              // The arrow lies above the field, so that a press on it opens the list.
              paddingInlineEnd: triggerPaddingInline + arrowSize + (tokens.spacing["2"] ?? 8),
              borderWidth: 0,
              backgroundColor: "transparent",
              color:
                state.selectedOption !== undefined
                  ? fieldTokens.foreground
                  : fieldTokens.foregroundMuted,
              fontFamily: uiFontFamily,
              fontSize: fieldText.fontSize,
              lineHeight: `${String(fieldText.lineHeight)}px`,
              textOverflow: "ellipsis",
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
            value={state.selectedValue}
          />
          <Box
            ariaHidden
            as="span"
            style={{
              position: "absolute",
              insetBlock: 0,
              insetInlineEnd: triggerPaddingInline,
              display: "flex",
              alignItems: "center",
              pointerEvents: "none",
            }}
          >
            {arrow}
          </Box>
        </SurfaceFrame>
        {minimumWidth}
      </Box>
    );
  }

  return (
    <Box id={props.id} ref={containerRef} style={wrapperStyle} testId={props.testId}>
      {props.name !== undefined ? (
        <NativeSelectPrimitive hiddenOnly name={props.name} value={state.selectedValue} />
      ) : null}
      <Box onPointerDown={handleTriggerPointerDown} style={{ display: "flex", width: "100%" }}>
        <PressablePrimitive
          ariaActiveDescendant={activeOptionId}
          ariaControls={presence.isMounted ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaErrorMessage={isInvalid ? formField.errorId : undefined}
          ariaExpanded={state.open}
          ariaHasPopup="listbox"
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel}
          ariaRequired={formField?.required === true ? true : undefined}
          dataAttributes={{
            "data-active-descendant": activeOptionId,
            "data-invalid": isInvalid ? "true" : undefined,
          }}
          disabled={isDisabled}
          id={formField?.fieldId}
          onBlur={() => {
            controller.handleTriggerBlur();
            formField?.notifyBlur();
          }}
          onFocus={() => {
            controller.handleTriggerFocus(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.handleTriggerHoverIn();
          }}
          onHoverOut={() => {
            controller.handleTriggerHoverOut();
          }}
          onKeyDown={handleKeyDown}
          onPress={handleToggleOpen}
          ref={assignTriggerRef}
          role="combobox"
          style={{
            display: "flex",
            padding: 0,
            margin: 0,
            borderWidth: 0,
            borderRadius: triggerRadius,
            ...given.corners,
            backgroundColor: "transparent",
            boxShadow: state.triggerFocused
              ? SurfaceEffectsResolver.resolveFocusRingShadow(
                  config.interaction.focusRing,
                  schemeTokens,
                )
              : undefined,
            outline: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
            width: "100%",
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          <SurfaceFrame
            as="span"
            emphasis={emphasis}
            fill={fieldFill}
            radius={triggerRadius}
            state={triggerSurfaceState}
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
              minHeight: controlHeight,
              width: "100%",
              paddingInline: triggerPaddingInline,
              boxSizing: "border-box",
              borderWidth: isBorderless ? 0 : undefined,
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
            <TextPrimitive
              as="span"
              style={{
                fontFamily: uiFontFamily,
                fontSize: fieldText.fontSize,
                lineHeight: `${String(fieldText.lineHeight)}px`,
                color:
                  state.selectedOption !== undefined
                    ? fieldTokens.foreground
                    : fieldTokens.foregroundMuted,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {state.selectedOption !== undefined ? state.selectedOption.label : placeholder}
            </TextPrimitive>
            <MotionView
              rotate={state.open ? 180 : 0}
              style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}
              tier="micro"
            >
              <Box ariaHidden as="span" style={{ display: "inline-flex", alignItems: "center" }}>
                {arrow}
              </Box>
            </MotionView>
          </SurfaceFrame>
        </PressablePrimitive>
      </Box>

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
              animation: dropdownAnimation,
            }}
            tabIndex={-1}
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
                  ariaLabel={props.searchPlaceholder ?? "Search options"}
                  enterKeyHint="done"
                  onChangeText={handleSearchChange}
                  onCompositionEnd={() => {
                    searchComposingRef.current = false;
                  }}
                  onCompositionStart={() => {
                    searchComposingRef.current = true;
                  }}
                  onKeyDown={handleSearchKeyDown}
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
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={state.searchQuery}
                />
              </Box>
            ) : null}

            <Box
              ariaLabel={props.ariaLabel ?? "Options"}
              focusRing="inside"
              id={listboxId}
              role="listbox"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["0.5"] ?? 2,
                flexShrink: 1,
                minHeight: 0,
                overflowY: "auto",
              }}
              tabIndex={-1}
              testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
            >
              {state.visibleOptions.length === 0 ? (
                <TextPrimitive
                  as="span"
                  style={{
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["2"] ?? 8,
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.emptyText ?? messages.noResults}
                </TextPrimitive>
              ) : (
                state.visibleOptions.map((item, idx) => {
                  const isSelected = item.option.value === state.selectedValue;
                  const isHighlighted = idx === state.activeIndex;
                  const isItemDisabled = item.option.disabled === true;

                  return (
                    <Box
                      key={item.option.value}
                      style={{ display: "flex", flexDirection: "column" }}
                    >
                      {item.isFirstInGroup && item.groupLabel !== undefined ? (
                        <TextPrimitive
                          as="span"
                          style={{
                            paddingInline: tokens.spacing["2.5"] ?? 10,
                            paddingTop: tokens.spacing["1.5"] ?? 6,
                            paddingBottom: tokens.spacing["0.5"] ?? 2,
                            fontFamily: uiFontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                            fontWeight: FontWeightStyleResolver.resolve(
                              config.typography.weights.semibold,
                            ),
                            color: schemeTokens.foregroundMuted,
                            ...UiLabelStyleResolver.resolveOverline(config),
                          }}
                        >
                          {item.groupLabel}
                        </TextPrimitive>
                      ) : null}
                      <PressablePrimitive
                        ariaSelected={isSelected}
                        disabled={isItemDisabled}
                        id={`${listboxId}-option-${toIdPart(item.option.value)}`}
                        onHoverIn={() => {
                          controller.handleOptionHover(idx, isItemDisabled);
                        }}
                        onKeyDown={handleKeyDown}
                        onPress={() => {
                          controller.commitSelection(
                            item.option.value,
                            item.option.disabled,
                            triggerRef.current,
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
                          backgroundColor: isHighlighted
                            ? TonalFillResolver.resolve(schemeTokens, "medium")
                            : "transparent",
                          color: schemeTokens.foreground,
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
                            ? `${props.testId}-option-${item.option.value}`
                            : undefined
                        }
                        type="button"
                      >
                        <Box as="span" style={{ display: "flex", flexDirection: "column" }}>
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily: uiFontFamily,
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
                            {item.option.label}
                          </TextPrimitive>
                          {item.option.description !== undefined ? (
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily: uiFontFamily,
                                fontSize: tokens.typography.xs.fontSize,
                                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                                color: schemeTokens.foregroundMuted,
                              }}
                            >
                              {item.option.description}
                            </TextPrimitive>
                          ) : null}
                        </Box>
                        {isSelected ? (
                          <Icon color={schemeTokens.ramps[tone].step11} name="check-lg" size="sm" />
                        ) : null}
                      </PressablePrimitive>
                    </Box>
                  );
                })
              )}
            </Box>
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
      {minimumWidth}
    </Box>
  );
}
