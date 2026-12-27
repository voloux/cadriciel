import { useCallback, useContext, useId, useMemo, useRef } from "react";

import { isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  AnchoredPanel,
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FieldPressController,
  FieldReachStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { SearchInputController } from "../controllers/search_input_controller.js";
import { SearchSuggestionRow } from "./SearchSuggestionRow.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SearchInputProps } from "../types/search_input_props.js";
import type { SearchInputState } from "../types/search_input_state.js";

export function SearchInput(props: SearchInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const composingRef = useRef(false);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<SearchInputState, SearchInputController>(
    () => new SearchInputController(props.value ?? props.defaultValue ?? "", isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        invalid: isInvalid,
        onChange,
        onSearch: props.onSearch,
        onClear: props.onClear,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
      });
    },
  );

  const currentValue = state.value;
  const { focused, listOpen, activeIndex } = state;
  useFormFieldValue(currentValue, focused);
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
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
  const inputId = props.id ?? formField?.fieldId ?? `vx-search-input-${generatedId}`;
  const listboxId = `${inputId}-recent-list`;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

  const suggestions = useMemo(
    () => SearchInputController.filterSuggestions(props.recentQueries, currentValue),
    [props.recentQueries, currentValue],
  );

  const showSuggestions = listOpen && suggestions.length > 0 && !isDisabled;
  const activeOptionId =
    showSuggestions && activeIndex >= 0 && activeIndex < suggestions.length
      ? `${listboxId}-opt-${String(activeIndex)}`
      : undefined;

  const rootRef = useRef<unknown>(null);
  const panelPosition = useAnchoredPanel({
    anchorRef: rootRef,
    open: showSuggestions,
    offset: tokens.spacing["1"] ?? 4,
    zIndex: config.layout.zIndex.dropdown,
  });

  const { ref: forwardedRef } = props;
  const inputNodeRef = useRef<unknown>(null);
  const assignInputRef = useCallback(
    (node: unknown): void => {
      inputNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const selectQuery = useCallback(
    (nextQuery: string): void => {
      controller.selectQuery(nextQuery);
    },
    [controller],
  );

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      controller.handleChangeText(nextValue);
    },
    [controller],
  );

  const handleClear = useCallback((): void => {
    controller.handleClear(inputNodeRef.current);
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(suggestions.length);
  }, [controller, suggestions.length]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly isComposing?: boolean | undefined;
      readonly preventDefault: () => void;
    }): void => {
      if (composingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      controller.handleKeyDown(event, suggestions, inputNodeRef.current);
    },
    [controller, suggestions],
  );

  const handleActivateIndex = useCallback(
    (index: number): void => {
      controller.setActiveIndex(index);
    },
    [controller],
  );

  const handlePointerEnter = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const showClear = currentValue.length > 0 && !isDisabled;
  const showShortcut = props.showShortcutBadge !== false && !focused && currentValue.length === 0;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
    };
    return { ...base, ...given.outer };
  }, [given.outer]);

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      ref={rootRef}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        ref={FieldPressController.observe}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["3"] ?? 12,
          gap: tokens.spacing["2"] ?? 8,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          cursor: isDisabled ? undefined : "text",
          animation: shakeAnimation,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            alignItems: "center",
            color: fieldTokens.foregroundMuted,
            flexShrink: 0,
          }}
        >
          <Icon name="search" size="md" />
        </Box>

        <TextInputPrimitive
          {...literalTextInput}
          ariaActiveDescendant={activeOptionId}
          ariaControls={showSuggestions ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
          ariaExpanded={showSuggestions}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? messages.search}
          disabled={isDisabled}
          enterKeyHint="search"
          id={inputId}
          inputMode="search"
          inputType="search"
          name={props.name}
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
          placeholder={props.placeholder ?? messages.searchPlaceholder}
          ref={assignInputRef}
          role="combobox"
          style={{
            flexGrow: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: fieldTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            paddingBlock: 0,
            boxSizing: "border-box",
            ...FieldReachStyleResolver.resolve({
              end: showShortcut || showClear ? 0 : (tokens.spacing["3"] ?? 12),
            }),
          }}
          testId={props.testId}
          value={currentValue}
        />

        {showShortcut ? (
          <TextPrimitive
            as="kbd"
            dir="ltr"
            style={{
              fontFamily: monoFontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: fieldTokens.foregroundMuted,
              ...BorderStyleResolver.resolve(tokens, fieldTokens, fieldTokens.borderSubtle),
              borderRadius: tokens.radii.xs,
              paddingInline: tokens.spacing["1.5"] ?? 6,
              paddingBlock: 1,
              flexShrink: 0,
            }}
            testId={props.testId !== undefined ? `${props.testId}-shortcut` : undefined}
            translate="no"
          >
            {props.shortcutHint ?? "/"}
          </TextPrimitive>
        ) : null}

        {showClear ? (
          <PressablePrimitive
            ariaLabel={messages.clearSearch}
            expandHitTarget
            onPress={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 0,
              backgroundColor: "transparent",
              color: fieldTokens.foregroundMuted,
              cursor: "pointer",
              padding: tokens.spacing["0.5"] ?? 2,
              flexShrink: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <Icon name="x-lg" size="sm" />
          </PressablePrimitive>
        ) : null}
      </SurfaceFrame>

      {showSuggestions ? (
        <AnchoredPanel passive position={panelPosition}>
          <SurfaceFrame
            ariaLabel={props.ariaLabel ?? "Search suggestions"}
            emphasis="soft"
            id={listboxId}
            radius={ComponentTokenOverrideResolver.resolveRadius(
              tokens,
              "popoverRadius",
              tokens.radii.md,
            )}
            role="listbox"
            style={{
              padding: tokens.spacing["1"] ?? 4,
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["0.5"] ?? 2,
              maxHeight: panelPosition.maxHeight,
              overflowY: "auto",
              boxSizing: "border-box",
              transformOrigin: panelPosition.transformOrigin,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            tabIndex={-1}
            tier="floating"
            tone="neutral"
          >
            {suggestions.map((query, index) => (
              <SearchSuggestionRow
                activeBackground={TonalFillResolver.resolve(schemeTokens, "subtle", "brand")}
                borderRadius={ComponentTokenOverrideResolver.resolveRowRadius(
                  tokens,
                  "popoverRadius",
                  tokens.radii.md,
                  tokens.spacing["1"] ?? 4,
                )}
                durationScale={config.motion.durationScale}
                fontFamily={fontFamily}
                fontSize={tokens.typography.sm.fontSize}
                foreground={schemeTokens.foreground}
                gap={tokens.spacing["2"] ?? 8}
                index={index}
                isActive={index === activeIndex}
                key={query}
                onActivate={handleActivateIndex}
                onSelect={selectQuery}
                optionId={`${listboxId}-opt-${String(index)}`}
                paddingBlock={tokens.spacing["1.5"] ?? 6}
                paddingInline={tokens.spacing["2"] ?? 8}
                query={query}
                reducedMotion={reducedMotion}
                testId={
                  props.testId !== undefined ? `${props.testId}-option-${String(index)}` : undefined
                }
              />
            ))}
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
