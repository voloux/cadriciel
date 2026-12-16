import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { MarkdownPreview } from "./markdown-preview.js";

import type { ReactElement } from "react";

import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MarkdownInputMode } from "../types/markdown-input-mode.js";
import type { MarkdownInputProps } from "../types/markdown-input-props.js";

interface ShortcutSpec {
  readonly id: string;
  readonly label: string;
  readonly icon: BootstrapIconName;
  readonly snippet: string;
  readonly blockLevel: boolean;
}

interface SelectionRangeTarget {
  readonly selectionStart: number | null;
  readonly selectionEnd: number | null;
}

function isSelectionRangeTarget(value: unknown): value is SelectionRangeTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "selectionStart" in value &&
    "selectionEnd" in value
  );
}

function wrapMarkdownSelection(
  content: string,
  start: number,
  end: number,
  shortcutId: string,
): string {
  const before = content.slice(0, start);
  const selected = content.slice(start, end);
  const after = content.slice(end);
  if (shortcutId === "bold") {
    return `${before}**${selected}**${after}`;
  }
  if (shortcutId === "italic") {
    return `${before}*${selected}*${after}`;
  }
  if (shortcutId === "code") {
    return `${before}\`${selected}\`${after}`;
  }
  if (shortcutId === "heading") {
    return `${before}## ${selected}${after}`;
  }
  if (shortcutId === "quote") {
    return `${before}> ${selected}${after}`;
  }
  return `${before}- ${selected}${after}`;
}

interface ModeTab {
  readonly id: MarkdownInputMode;
  readonly label: string;
}

const MODE_TABS: readonly ModeTab[] = [
  { id: "write", label: "Write" },
  { id: "preview", label: "Preview" },
  { id: "split", label: "Split" },
];

const SHORTCUTS: readonly ShortcutSpec[] = [
  { id: "bold", label: "Insert bold", icon: "type-bold", snippet: "**bold**", blockLevel: false },
  {
    id: "italic",
    label: "Insert italic",
    icon: "type-italic",
    snippet: "*italic*",
    blockLevel: false,
  },
  { id: "code", label: "Insert code", icon: "code-slash", snippet: "`code`", blockLevel: false },
  {
    id: "heading",
    label: "Insert heading",
    icon: "type-h2",
    snippet: "## Heading",
    blockLevel: true,
  },
  { id: "quote", label: "Insert quote", icon: "quote", snippet: "> Quote", blockLevel: true },
  { id: "list", label: "Insert list item", icon: "list-ul", snippet: "- Item", blockLevel: true },
];

export function MarkdownInput(props: MarkdownInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const textareaRef = useRef<unknown>(null);
  const tabNodesRef = useRef<Map<MarkdownInputMode, unknown>>(new Map());
  const isRtl = config.layout.direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const inputId = props.id ?? formField?.fieldId ?? `vx-markdown-input-${generatedId}`;
  const describedBy = formField?.describedBy;

  const [internalValue, setInternalValue] = useState(props.defaultValue ?? "");
  const [internalMode, setInternalMode] = useState<MarkdownInputMode>(props.defaultMode ?? "write");
  const [focused, setFocused] = useState(false);
  const [hoveredShortcutId, setHoveredShortcutId] = useState<string | null>(null);
  const [pressedShortcutId, setPressedShortcutId] = useState<string | null>(null);

  const content = props.value ?? internalValue;
  const activeMode = props.mode ?? internalMode;

  const updateValue = useCallback(
    (nextValue: string): void => {
      const clamped =
        props.maxLength !== undefined ? nextValue.slice(0, props.maxLength) : nextValue;
      if (props.value === undefined) {
        setInternalValue(clamped);
      }
      props.onChange?.(clamped);
    },
    [props],
  );

  const handleModeChange = useCallback(
    (nextMode: MarkdownInputMode): void => {
      if (props.mode === undefined) {
        setInternalMode(nextMode);
      }
      props.onModeChange?.(nextMode);
    },
    [props],
  );

  // APG tabs pattern: one tab stop, arrows / Home / End move between tabs.
  const handleTabKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }, index: number): void => {
      let nextIndex = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const forward = (event.key === "ArrowRight") !== isRtl;
        nextIndex = (index + (forward ? 1 : -1) + MODE_TABS.length) % MODE_TABS.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = MODE_TABS.length - 1;
      }
      const nextTab = MODE_TABS[nextIndex];
      if (nextTab === undefined) {
        return;
      }
      event.preventDefault();
      handleModeChange(nextTab.id);
      focusDomElement(tabNodesRef.current.get(nextTab.id));
    },
    [handleModeChange, isRtl],
  );

  const handleShortcut = useCallback(
    (shortcut: ShortcutSpec): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      const node = textareaRef.current;
      if (
        isSelectionRangeTarget(node) &&
        typeof node.selectionStart === "number" &&
        typeof node.selectionEnd === "number" &&
        node.selectionEnd > node.selectionStart
      ) {
        updateValue(
          wrapMarkdownSelection(content, node.selectionStart, node.selectionEnd, shortcut.id),
        );
        return;
      }
      if (shortcut.blockLevel) {
        const prefix = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
        updateValue(`${content}${prefix}${shortcut.snippet}`);
        return;
      }
      const prefix =
        content.length > 0 && !content.endsWith(" ") && !content.endsWith("\n") ? " " : "";
      updateValue(`${content}${prefix}${shortcut.snippet}`);
    },
    [content, isDisabled, isReadOnly, updateValue],
  );

  const handleEditorKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.metaKey || event.ctrlKey) {
        const lower = event.key.toLowerCase();
        if (lower === "b") {
          const boldShortcut = SHORTCUTS[0];
          if (boldShortcut !== undefined) {
            event.preventDefault();
            handleShortcut(boldShortcut);
          }
          return;
        }
        if (lower === "i") {
          const italicShortcut = SHORTCUTS[1];
          if (italicShortcut !== undefined) {
            event.preventDefault();
            handleShortcut(italicShortcut);
          }
        }
      }
    },
    [handleShortcut, isDisabled, isReadOnly],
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

  const charCountLabel =
    props.maxLength !== undefined
      ? `${String(content.length)} / ${String(props.maxLength)} characters`
      : `${String(content.length)} characters`;

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (focused) {
    surfaceState = "focus";
  } else if (isInvalid) {
    surfaceState = "invalid";
  }

  return (
    <Box style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        invalid={isInvalid}
        radius={resolveInputRadius(tokens, config.defaults.input.shape, true)}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderWidth: config.defaults.input.borderless && !isInvalid && !focused ? 0 : undefined,
          animation: shakeAnimation,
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
            {MODE_TABS.map((tab, tabIndex) => {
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
                      fontWeight: resolveFontWeight(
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
            {SHORTCUTS.map((shortcut) => {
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
                ariaInvalid={isInvalid}
                ariaLabel={props.ariaLabel ?? "Markdown editor"}
                ariaRequired={formField?.required === true ? true : undefined}
                disabled={isDisabled}
                id={inputId}
                maxLength={props.maxLength}
                multiline
                onBlur={() => {
                  setFocused(false);
                }}
                onChangeText={updateValue}
                onFocus={() => {
                  setFocused(true);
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
