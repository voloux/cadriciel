import { useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { isComposingKeyEvent, NestedEventGuard, useMvcController } from "@voloux/ui/core";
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
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  DomInteractionController,
  InputSurfaceStyleResolver,
  SegmentedStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { MarkdownInputController } from "../controllers/markdown_input_controller.js";
import { MarkdownPreview } from "./MarkdownPreview.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MarkdownInputMode } from "../types/markdown_input_mode.js";
import type { MarkdownInputProps } from "../types/markdown_input_props.js";
import type { MarkdownInputState } from "../types/markdown_input_state.js";
import type { MarkdownShortcutSpec } from "../types/markdown_shortcut_spec.js";

export function MarkdownInput(props: MarkdownInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const textareaRef = useRef<unknown>(null);
  const composingRef = useRef(false);
  const tabNodesRef = useRef<Map<MarkdownInputMode, unknown>>(new Map());
  const isRtl = useVolouxContext().direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlledValue = props.value !== undefined;
  const isControlledMode = props.mode !== undefined;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const segmented = SegmentedStyleResolver.resolve({
    tokens,
    schemeTokens: fieldTokens,
    reducedMotion,
  });
  const inputId = props.id ?? formField?.fieldId ?? `vx-markdown-input-${generatedId}`;
  const describedBy = formField?.describedBy;

  const [hoveredShortcutId, setHoveredShortcutId] = useState<string | null>(null);
  const [pressedShortcutId, setPressedShortcutId] = useState<string | null>(null);

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<MarkdownInputState, MarkdownInputController>(
    () =>
      new MarkdownInputController(
        props.value ?? props.defaultValue ?? "",
        props.mode ?? props.defaultMode ?? "write",
        isControlledValue,
        isControlledMode,
      ),
    (instance) => {
      instance.syncOptions({
        controlledValue: isControlledValue,
        value: props.value,
        controlledMode: isControlledMode,
        mode: props.mode,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        maxLength: props.maxLength,
        onChange,
        onModeChange: props.onModeChange,
      });
    },
  );

  const content = state.value;
  const activeMode = state.mode;
  const { focused } = state;
  useFormFieldValue(content, focused);

  useLayoutEffect(() => {
    controller.restoreSelection(textareaRef.current);
  }, [content, controller]);

  const updateValue = useCallback(
    (nextValue: string): void => {
      controller.updateValue(nextValue);
    },
    [controller],
  );

  const handleModeChange = useCallback(
    (nextMode: MarkdownInputMode): void => {
      controller.handleModeChange(nextMode);
    },
    [controller],
  );

  // APG tabs pattern: one tab stop, arrows / Home / End move between tabs.
  const handleTabKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }, index: number): void => {
      controller.handleTabKeyDown(event, index, isRtl, tabNodesRef.current);
    },
    [controller, isRtl],
  );

  const handleShortcut = useCallback(
    (shortcut: MarkdownShortcutSpec): void => {
      controller.handleShortcut(shortcut, textareaRef.current);
    },
    [controller],
  );

  const handleEditorKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly isComposing?: boolean | undefined;
      readonly preventDefault: () => void;
    }): void => {
      if (composingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      controller.handleEditorKeyDown(event, textareaRef.current);
    },
    [controller],
  );

  const handleBarPress = useCallback(
    (event: { readonly button?: number; readonly preventDefault: () => void }): void => {
      controller.handleBarPress(event, textareaRef.current);
    },
    [controller],
  );

  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const editorFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const editorLineHeight = Math.round(editorFontSize * 1.5);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      fontFamily: uiFontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [uiFontFamily, props.style]);

  const isSplit = activeMode === "split";
  const showWrite = activeMode === "write" || isSplit;
  const showPreview = activeMode === "preview" || isSplit;
  const lineWidth = BorderStyleResolver.resolveWidth(tokens);
  // Beside the editor the preview shows its left line, and below it its top line. The other one
  // lies outside of the box around both, which cuts it off.
  const dividerStyle: PrimitiveStyle = {
    borderWidth: 0,
    borderInlineStartWidth: lineWidth,
    borderTopWidth: lineWidth,
    borderStyle: "solid",
    borderInlineStartColor: fieldTokens.borderSubtle,
    borderTopColor: fieldTokens.borderSubtle,
    marginInlineStart: -lineWidth,
    marginTop: -lineWidth,
  };
  const charCountLabel = controller.formatCharCountLabel();
  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;

  return (
    <Box dataAttributes={NestedEventGuard.PRESS_AREA} style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape, true)}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <Box
          onMouseDown={handleBarPress}
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            paddingBlock: tokens.spacing["1.5"] ?? 6,
            paddingInline: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
            borderStyle: "solid",
            borderBottomColor: fieldTokens.borderSubtle,
          }}
        >
          <Box ariaLabel="Editor view mode" role="tablist" style={segmented.trackStyle}>
            {MarkdownInputController.MODE_TABS.map((tab, tabIndex) => {
              const isSelected = activeMode === tab.id;
              return (
                <PressablePrimitive
                  ariaSelected={isSelected}
                  key={tab.id}
                  onKeyDown={(event) => {
                    handleTabKeyDown(event, tabIndex);
                  }}
                  onPress={() => {
                    handleModeChange(tab.id);
                  }}
                  ref={(node: unknown) => {
                    if (node === null) {
                      tabNodesRef.current.delete(tab.id);
                    } else {
                      tabNodesRef.current.set(tab.id, node);
                    }
                  }}
                  role="tab"
                  tabIndex={isSelected ? 0 : -1}
                  style={segmented.resolveSegmentStyle({ selected: isSelected })}
                  testId={props.testId !== undefined ? `${props.testId}-mode-${tab.id}` : undefined}
                  type="button"
                >
                  <TextPrimitive as="span" style={segmented.resolveSegmentTextStyle(isSelected)}>
                    {tab.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>

          <Box
            ariaLabel="Markdown shortcuts"
            onMouseDown={DomInteractionController.keepFocus}
            role="toolbar"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
            }}
          >
            {MarkdownInputController.SHORTCUTS.map((shortcut) => {
              const shortcutDisabled = isDisabled || isReadOnly || activeMode === "preview";
              const isShortcutHovered = hoveredShortcutId === shortcut.id && !shortcutDisabled;
              const isShortcutPressed = pressedShortcutId === shortcut.id && !shortcutDisabled;
              return (
                <PressablePrimitive
                  ariaLabel={shortcut.label}
                  disabled={shortcutDisabled}
                  key={shortcut.id}
                  onHoverIn={() => {
                    if (!shortcutDisabled) {
                      setHoveredShortcutId(shortcut.id);
                    }
                  }}
                  onHoverOut={() => {
                    setHoveredShortcutId((prev) => (prev === shortcut.id ? null : prev));
                    setPressedShortcutId((prev) => (prev === shortcut.id ? null : prev));
                  }}
                  onPress={() => {
                    handleShortcut(shortcut);
                  }}
                  onPressIn={() => {
                    if (!shortcutDisabled) {
                      setPressedShortcutId(shortcut.id);
                    }
                  }}
                  onPressOut={() => {
                    setPressedShortcutId((prev) => (prev === shortcut.id ? null : prev));
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: TextScaleResolver.resolveRoom(tokens, 28),
                    height: TextScaleResolver.resolveRoom(tokens, 28),
                    padding: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor: isShortcutHovered
                      ? TonalFillResolver.resolve(fieldTokens)
                      : "transparent",
                    color: isShortcutHovered ? fieldTokens.foreground : fieldTokens.foregroundMuted,
                    opacity:
                      shortcutDisabled && !isDisabled ? config.interaction.disabledOpacity : 1,
                    cursor: shortcutDisabled ? "not-allowed" : "pointer",
                    transform: isShortcutPressed && !reducedMotion ? "scale(0.94)" : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    props.testId !== undefined
                      ? `${props.testId}-shortcut-${shortcut.id}`
                      : undefined
                  }
                  type="button"
                >
                  <Icon name={shortcut.icon} size={TextScaleResolver.resolve(tokens, 15)} />
                </PressablePrimitive>
              );
            })}
          </Box>
        </Box>

        <Box
          style={{
            display: "grid",
            gridTemplateColumns: isSplit
              ? `repeat(auto-fit, minmax(min(100%, ${String(TextScaleResolver.resolveRoom(tokens, 220))}px), 1fr))`
              : "minmax(0, 1fr)",
            minHeight: 140,
            overflow: "hidden",
          }}
        >
          {showWrite ? (
            <Box
              style={{
                animation: reducedMotion
                  ? undefined
                  : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
              }}
            >
              <TextInputPrimitive
                ariaDescribedBy={describedBy}
                ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
                ariaInvalid={isInvalid}
                ariaLabel={props.ariaLabel ?? "Markdown editor"}
                ariaRequired={formField?.required === true ? true : undefined}
                disabled={isDisabled}
                id={inputId}
                maxLength={props.maxLength}
                multiline
                onBlur={() => {
                  controller.handleBlur();
                  formField?.notifyBlur();
                }}
                onChangeText={updateValue}
                onCompositionEnd={() => {
                  composingRef.current = false;
                }}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onFocus={() => {
                  controller.handleFocus(textareaRef.current);
                }}
                onKeyDown={handleEditorKeyDown}
                placeholder={props.placeholder ?? "Write Markdown..."}
                readOnly={isReadOnly}
                ref={textareaRef}
                rows={props.rows ?? 6}
                style={{
                  width: "100%",
                  height: "100%",
                  boxSizing: "border-box",
                  padding: tokens.spacing["3"] ?? 12,
                  borderWidth: 0,
                  outline: "none",
                  resize: "none",
                  backgroundColor: "transparent",
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: editorFontSize,
                  lineHeight: `${String(editorLineHeight)}px`,
                  color: fieldTokens.foreground,
                }}
                testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
                value={content}
              />
            </Box>
          ) : null}

          {showPreview ? (
            <Box
              style={{
                ...(isSplit ? dividerStyle : undefined),
                animation: reducedMotion
                  ? undefined
                  : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
              }}
            >
              <MarkdownPreview
                source={content}
                testId={props.testId !== undefined ? `${props.testId}-preview` : undefined}
              />
            </Box>
          ) : null}
        </Box>

        <Box
          onMouseDown={handleBarPress}
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "flex-end",
            paddingBlock: tokens.spacing["1.5"] ?? 6,
            paddingInline: tokens.spacing["3"] ?? 12,
            borderWidth: 0,
            borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
            borderStyle: "solid",
            borderTopColor: fieldTokens.borderSubtle,
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              fontVariantNumeric: "tabular-nums",
              color: fieldTokens.foregroundMuted,
            }}
            testId={props.testId !== undefined ? `${props.testId}-count` : undefined}
          >
            {charCountLabel}
          </TextPrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
