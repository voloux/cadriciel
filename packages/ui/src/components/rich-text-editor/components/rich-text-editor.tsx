import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { createUndoRedoHistory, fuzzyFilterItems } from "@voloux/ui/core";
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
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { defaultSlashCommands } from "../constants/default-slash-commands.js";
import { applyRichTextFormat } from "../utils/apply-rich-text-format.js";

import type { ReactElement } from "react";

import type { UndoRedoHistory } from "@voloux/ui/core";
import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RichTextEditorProps } from "../types/rich-text-editor-props.js";
import type { RichTextFormat } from "../types/rich-text-format.js";
import type { SlashCommandItem } from "../types/slash-command-item.js";

interface ToolbarAction {
  readonly id: RichTextFormat;
  readonly label: string;
  readonly icon: BootstrapIconName;
}

interface EditorKeyEvent {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly isComposing?: boolean | undefined;
  readonly preventDefault: () => void;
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

function wrapSelectedRichText(
  content: string,
  start: number,
  end: number,
  format: RichTextFormat,
): string {
  const before = content.slice(0, start);
  const selected = content.slice(start, end);
  const after = content.slice(end);
  if (format === "bold") {
    return `${before}**${selected}**${after}`;
  }
  if (format === "italic") {
    return `${before}*${selected}*${after}`;
  }
  if (format === "code") {
    return `${before}\`${selected}\`${after}`;
  }
  if (format === "heading") {
    return `${before}## ${selected}${after}`;
  }
  return `${before}- ${selected}${after}`;
}

const TOOLBAR_ACTIONS: readonly ToolbarAction[] = [
  { id: "bold", label: "Bold", icon: "type-bold" },
  { id: "italic", label: "Italic", icon: "type-italic" },
  { id: "code", label: "Code", icon: "code-slash" },
  { id: "heading", label: "Heading", icon: "type-h2" },
  { id: "list", label: "List", icon: "list-ul" },
];

export function RichTextEditor(props: RichTextEditorProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const inputId = props.id ?? formField?.fieldId ?? `vx-rich-text-${generatedId}`;
  const slashMenuId = `${inputId}-slash-menu`;
  const describedBy = formField?.describedBy;

  const initialContent = props.value ?? props.defaultValue ?? "";
  const historyRef = useRef<UndoRedoHistory<string> | null>(null);
  const textareaRef = useRef<unknown>(null);

  const getHistory = useCallback((): UndoRedoHistory<string> => {
    historyRef.current ??= createUndoRedoHistory<string>({ initial: initialContent });
    return historyRef.current;
  }, [initialContent]);

  const [internalValue, setInternalValue] = useState(initialContent);
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [activeSlashIndex, setActiveSlashIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hoveredToolbarId, setHoveredToolbarId] = useState<string | null>(null);
  const [pressedToolbarId, setPressedToolbarId] = useState<string | null>(null);

  const content = props.value ?? internalValue;

  const slashQuery = useMemo((): string | null => {
    if (slashDismissed || isDisabled || isReadOnly) {
      return null;
    }
    const match = /(?:^|\s)\/([a-zA-Z]*)$/.exec(content);
    if (match === null) {
      return null;
    }
    return match[1] ?? "";
  }, [content, slashDismissed, isDisabled, isReadOnly]);

  const slashCommands = useMemo((): readonly SlashCommandItem[] => {
    if (slashQuery === null) {
      return [];
    }
    if (slashQuery.length === 0) {
      return defaultSlashCommands;
    }
    const results = fuzzyFilterItems(
      defaultSlashCommands,
      slashQuery,
      (item) => `${item.label} ${item.description}`,
    );
    return results.map((entry) => entry.item);
  }, [slashQuery]);

  const commitContent = useCallback(
    (nextValue: string): void => {
      const history = getHistory();
      if (history.getPresent() !== nextValue) {
        history.push(nextValue);
        setCanUndo(history.canUndo());
        setCanRedo(history.canRedo());
      }
      if (props.value === undefined) {
        setInternalValue(nextValue);
      }
      props.onChange?.(nextValue);
    },
    [getHistory, props],
  );

  const handleTextChange = useCallback(
    (nextText: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      setSlashDismissed(false);
      setActiveSlashIndex(0);
      commitContent(nextText);
    },
    [commitContent, isDisabled, isReadOnly],
  );

  const handleApplyFormat = useCallback(
    (format: RichTextFormat, fromSlashMenu: boolean): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      const node = textareaRef.current;
      if (
        !fromSlashMenu &&
        isSelectionRangeTarget(node) &&
        typeof node.selectionStart === "number" &&
        typeof node.selectionEnd === "number" &&
        node.selectionEnd > node.selectionStart
      ) {
        const nextValue = wrapSelectedRichText(
          content,
          node.selectionStart,
          node.selectionEnd,
          format,
        );
        setSlashDismissed(true);
        commitContent(nextValue);
        return;
      }
      const nextValue = applyRichTextFormat(content, format, fromSlashMenu);
      setSlashDismissed(true);
      commitContent(nextValue);
    },
    [commitContent, content, isDisabled, isReadOnly],
  );

  const handleUndo = useCallback((): void => {
    const history = getHistory();
    if (isDisabled || isReadOnly || !history.canUndo()) {
      return;
    }
    const previous = history.undo();
    setCanUndo(history.canUndo());
    setCanRedo(history.canRedo());
    if (props.value === undefined) {
      setInternalValue(previous);
    }
    props.onChange?.(previous);
  }, [getHistory, isDisabled, isReadOnly, props]);

  const handleRedo = useCallback((): void => {
    const history = getHistory();
    if (isDisabled || isReadOnly || !history.canRedo()) {
      return;
    }
    const next = history.redo();
    setCanUndo(history.canUndo());
    setCanRedo(history.canRedo());
    if (props.value === undefined) {
      setInternalValue(next);
    }
    props.onChange?.(next);
  }, [getHistory, isDisabled, isReadOnly, props]);

  const handleKeyDown = useCallback(
    (event: EditorKeyEvent): void => {
      // Keys pressed while an IME composition is open belong to the IME.
      if (isDisabled || isReadOnly || event.isComposing === true) {
        return;
      }
      if (slashQuery !== null && slashCommands.length > 0) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveSlashIndex((prev) => (prev + 1) % slashCommands.length);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveSlashIndex((prev) => (prev <= 0 ? slashCommands.length - 1 : prev - 1));
          return;
        }
        if (event.key === "Enter") {
          const safeIndex = activeSlashIndex < slashCommands.length ? activeSlashIndex : 0;
          const chosen = slashCommands[safeIndex];
          if (chosen !== undefined) {
            event.preventDefault();
            handleApplyFormat(chosen.format, true);
            return;
          }
        }
      }
      if (event.key === "Escape" && slashQuery !== null) {
        event.preventDefault();
        setSlashDismissed(true);
        return;
      }
      if (event.metaKey || event.ctrlKey) {
        const lower = event.key.toLowerCase();
        // The editor owns its history: the browser's native undo stack is discarded each
        // time a toolbar or slash action replaces the controlled value, so the keyboard
        // shortcuts have to drive the same history as the Undo/Redo buttons.
        if (lower === "z") {
          event.preventDefault();
          if (event.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
          return;
        }
        if (lower === "y" && event.ctrlKey) {
          event.preventDefault();
          handleRedo();
          return;
        }
        if (lower === "b") {
          event.preventDefault();
          handleApplyFormat("bold", false);
          return;
        }
        if (lower === "i") {
          event.preventDefault();
          handleApplyFormat("italic", false);
        }
      }
    },
    [
      activeSlashIndex,
      handleApplyFormat,
      handleRedo,
      handleUndo,
      isDisabled,
      isReadOnly,
      slashCommands,
      slashQuery,
    ],
  );

  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.5);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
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

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (focused) {
    surfaceState = "focus";
  } else if (isInvalid) {
    surfaceState = "invalid";
  }

  const activeSlashCommand =
    slashQuery !== null
      ? slashCommands[activeSlashIndex < slashCommands.length ? activeSlashIndex : 0]
      : undefined;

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
          ariaLabel="Formatting toolbar"
          role="toolbar"
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            paddingBlock: 6,
            paddingInline: 8,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: "solid",
            borderBottomColor: schemeTokens.ramps.neutral.step5,
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}>
            {TOOLBAR_ACTIONS.map((action) => {
              const btnDisabled = isDisabled || isReadOnly;
              const isBtnHovered = hoveredToolbarId === action.id && !btnDisabled;
              const isBtnPressed = pressedToolbarId === action.id && !btnDisabled;
              return (
                <PressablePrimitive
                  ariaLabel={action.label}
                  disabled={btnDisabled}
                  key={action.id}
                  onHoverIn={() => {
                    if (!btnDisabled) {
                      setHoveredToolbarId(action.id);
                    }
                  }}
                  onHoverOut={() => {
                    setHoveredToolbarId((prev) => (prev === action.id ? null : prev));
                    setPressedToolbarId((prev) => (prev === action.id ? null : prev));
                  }}
                  onPress={() => {
                    handleApplyFormat(action.id, false);
                  }}
                  onPressIn={() => {
                    if (!btnDisabled) {
                      setPressedToolbarId(action.id);
                    }
                  }}
                  onPressOut={() => {
                    setPressedToolbarId((prev) => (prev === action.id ? null : prev));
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
                    backgroundColor: isBtnHovered
                      ? schemeTokens.ramps.neutral.step3
                      : "transparent",
                    color: isBtnHovered
                      ? schemeTokens.ramps.neutral.step12
                      : schemeTokens.ramps.neutral.step11,
                    cursor: btnDisabled ? "not-allowed" : "pointer",
                    transform: isBtnPressed && !reducedMotion ? "scale(0.94)" : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-format-${action.id}` : undefined
                  }
                  type="button"
                >
                  <Icon name={action.icon} size={15} />
                </PressablePrimitive>
              );
            })}
          </Box>

          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}>
            <PressablePrimitive
              ariaLabel="Undo"
              disabled={isDisabled || isReadOnly || !canUndo}
              onHoverIn={() => {
                if (!isDisabled && !isReadOnly && canUndo) {
                  setHoveredToolbarId("undo");
                }
              }}
              onHoverOut={() => {
                setHoveredToolbarId((prev) => (prev === "undo" ? null : prev));
                setPressedToolbarId((prev) => (prev === "undo" ? null : prev));
              }}
              onPress={handleUndo}
              onPressIn={() => {
                if (!isDisabled && !isReadOnly && canUndo) {
                  setPressedToolbarId("undo");
                }
              }}
              onPressOut={() => {
                setPressedToolbarId((prev) => (prev === "undo" ? null : prev));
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
                backgroundColor:
                  hoveredToolbarId === "undo" && canUndo
                    ? schemeTokens.ramps.neutral.step3
                    : "transparent",
                color:
                  hoveredToolbarId === "undo" && canUndo
                    ? schemeTokens.ramps.neutral.step12
                    : schemeTokens.ramps.neutral.step11,
                opacity: canUndo ? 1 : 0.45,
                cursor: isDisabled || isReadOnly || !canUndo ? "not-allowed" : "pointer",
                transform:
                  pressedToolbarId === "undo" && canUndo && !reducedMotion
                    ? "scale(0.94)"
                    : undefined,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-undo` : undefined}
              type="button"
            >
              <Icon name="arrow-counterclockwise" size={15} />
            </PressablePrimitive>

            <PressablePrimitive
              ariaLabel="Redo"
              disabled={isDisabled || isReadOnly || !canRedo}
              onHoverIn={() => {
                if (!isDisabled && !isReadOnly && canRedo) {
                  setHoveredToolbarId("redo");
                }
              }}
              onHoverOut={() => {
                setHoveredToolbarId((prev) => (prev === "redo" ? null : prev));
                setPressedToolbarId((prev) => (prev === "redo" ? null : prev));
              }}
              onPress={handleRedo}
              onPressIn={() => {
                if (!isDisabled && !isReadOnly && canRedo) {
                  setPressedToolbarId("redo");
                }
              }}
              onPressOut={() => {
                setPressedToolbarId((prev) => (prev === "redo" ? null : prev));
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
                backgroundColor:
                  hoveredToolbarId === "redo" && canRedo
                    ? schemeTokens.ramps.neutral.step3
                    : "transparent",
                color:
                  hoveredToolbarId === "redo" && canRedo
                    ? schemeTokens.ramps.neutral.step12
                    : schemeTokens.ramps.neutral.step11,
                opacity: canRedo ? 1 : 0.45,
                cursor: isDisabled || isReadOnly || !canRedo ? "not-allowed" : "pointer",
                transform:
                  pressedToolbarId === "redo" && canRedo && !reducedMotion
                    ? "scale(0.94)"
                    : undefined,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-redo` : undefined}
              type="button"
            >
              <Icon name="arrow-clockwise" size={15} />
            </PressablePrimitive>
          </Box>
        </Box>

        <TextInputPrimitive
          ariaActiveDescendant={
            activeSlashCommand !== undefined ? `${slashMenuId}-${activeSlashCommand.id}` : undefined
          }
          ariaControls={activeSlashCommand !== undefined ? slashMenuId : undefined}
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid}
          ariaLabel={props.ariaLabel ?? "Rich text editor"}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          id={inputId}
          multiline
          onBlur={() => {
            setFocused(false);
          }}
          onChangeText={handleTextChange}
          onFocus={() => {
            setFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder ?? "Write content or type / for commands..."}
          readOnly={isReadOnly}
          ref={textareaRef}
          rows={props.minRows ?? 5}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: 12,
            borderWidth: 0,
            outline: "none",
            resize: "none",
            backgroundColor: "transparent",
            fontFamily: uiFontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            color: schemeTokens.ramps.neutral.step12,
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={content}
        />
      </SurfaceFrame>

      {slashQuery !== null && slashCommands.length > 0 ? (
        <Box
          ariaLabel="Slash commands"
          id={slashMenuId}
          role="menu"
          style={{
            position: "absolute",
            top: "100%",
            insetInlineStart: 0,
            width: "100%",
            maxWidth: 280,
            marginTop: 6,
            zIndex: config.layout.zIndex.dropdown,
          }}
          testId={props.testId !== undefined ? `${props.testId}-slash-menu` : undefined}
        >
          <SurfaceFrame
            emphasis="soft"
            radius={tokens.radii.md}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
              padding: 6,
              transformOrigin: config.layout.direction === "rtl" ? "top right" : "top left",
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            tier="floating"
          >
            {slashCommands.map((item, index) => {
              const isHighlighted =
                index === (activeSlashIndex < slashCommands.length ? activeSlashIndex : 0);
              return (
                <PressablePrimitive
                  id={`${slashMenuId}-${item.id}`}
                  key={item.id}
                  onHoverIn={() => {
                    setActiveSlashIndex(index);
                  }}
                  onPress={() => {
                    handleApplyFormat(item.format, true);
                  }}
                  role="menuitem"
                  // Driven from the textarea via aria-activedescendant, not a tab stop.
                  tabIndex={-1}
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingBlock: 6,
                    paddingInline: 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: isHighlighted ? schemeTokens.ramps.brand.step3 : "transparent",
                    cursor: "pointer",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-slash-${item.id}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      color: schemeTokens.ramps.neutral.step12,
                    }}
                  >
                    {item.label}
                  </TextPrimitive>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.ramps.neutral.step11,
                    }}
                  >
                    {item.description}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </SurfaceFrame>
        </Box>
      ) : null}
    </Box>
  );
}
