import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { FontWeightStyleResolver, InputSurfaceStyleResolver } from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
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
  const isRtl = config.layout.direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlledValue = props.value !== undefined;
  const isControlledMode = props.mode !== undefined;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const inputId = props.id ?? formField?.fieldId ?? `vx-markdown-input-${generatedId}`;
  const describedBy = formField?.describedBy;

  const [hoveredShortcutId, setHoveredShortcutId] = useState<string | null>(null);
  const [pressedShortcutId, setPressedShortcutId] = useState<string | null>(null);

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
        onChange: props.onChange,
        onModeChange: props.onModeChange,
      });
    },
  );

  const content = state.value;
  const activeMode = state.mode;
  const { focused } = state;

  const updateValue = useCallback(
    (nextValue: string): void => {
      controller.updateValue(nextValue);
      formField?.notifyChange();
    },
    [controller, formField],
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

  const showWrite = activeMode === "write" || activeMode === "split";
  const showPreview = activeMode === "preview" || activeMode === "split";
  const charCountLabel = controller.formatCharCountLabel();
  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;

  return (
    <Box style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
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
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            paddingBlock: 6,
            paddingInline: 8,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: "solid",
            borderBottomColor: schemeTokens.ramps.neutral.step5,
          }}
        >
          <Box
            ariaLabel="Editor view mode"
            role="tablist"
            style={{ display: "flex", flexDirection: "row", gap: 4 }}
          >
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
                  style={{
                    paddingBlock: 4,
                    paddingInline: 10,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: isSelected ? schemeTokens.ramps.brand.step3 : "transparent",
                    boxShadow: isSelected
                      ? `inset 0 -2px 0 ${schemeTokens.ramps.brand.step9}`
                      : undefined,
                    cursor: "pointer",
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-mode-${tab.id}` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(
                        isSelected
                          ? config.typography.weights.semibold
                          : config.typography.weights.medium,
                      ),
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.ramps.neutral.step11,
                      transition: reducedMotion
                        ? undefined
                        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                  >
                    {tab.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>

          <Box
            ariaLabel="Markdown shortcuts"
            role="toolbar"
            style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}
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
                    width: 28,
                    height: 28,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: isShortcutHovered
                      ? schemeTokens.ramps.neutral.step3
                      : "transparent",
                    color: isShortcutHovered
                      ? schemeTokens.ramps.neutral.step12
                      : schemeTokens.ramps.neutral.step11,
                    opacity: shortcutDisabled ? 0.45 : 1,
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
                  <Icon name={shortcut.icon} size={15} />
                </PressablePrimitive>
              );
            })}
          </Box>
        </Box>

        <Box
          style={{
            display: "grid",
            gridTemplateColumns: activeMode === "split" ? "1fr 1fr" : "1fr",
            minHeight: 140,
          }}
        >
          {showWrite ? (
            <Box
              style={{
                borderWidth: 0,
                borderInlineEndWidth: activeMode === "split" ? 1 : 0,
                borderStyle: "solid",
                borderInlineEndColor: schemeTokens.ramps.neutral.step5,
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
                  controller.setFocused(false);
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
                  controller.setFocused(true);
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
                  padding: 12,
                  borderWidth: 0,
                  outline: "none",
                  resize: "none",
                  backgroundColor: "transparent",
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: editorFontSize,
                  lineHeight: `${String(editorLineHeight)}px`,
                  color: schemeTokens.ramps.neutral.step12,
                }}
                testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
                value={content}
              />
            </Box>
          ) : null}

          {showPreview ? (
            <Box
              style={{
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
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "flex-end",
            paddingBlock: 6,
            paddingInline: 12,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: "solid",
            borderTopColor: schemeTokens.ramps.neutral.step5,
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              fontVariantNumeric: "tabular-nums",
              color: schemeTokens.ramps.neutral.step11,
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
