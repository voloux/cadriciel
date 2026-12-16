import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  PressablePrimitive,
  Icon,
  TextPrimitive,
  useClipboard,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { tokenizeCodeLine } from "../../../utils/tokenize-code-line.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveCodeLineStyle } from "../styles/resolve-code-line-style.js";
import { parseCodeLines } from "../utils/parse-code-lines.js";

import type { ReactElement } from "react";

import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { CodeSyntaxToken } from "../../../types/code-syntax-token.js";
import type { CodeBlockProps } from "../types/code-block-props.js";

function resolveSyntaxTokenColor(
  kind: CodeSyntaxToken["kind"],
  schemeTokens: SchemeTokenSet,
): string | undefined {
  switch (kind) {
    case "keyword": {
      return schemeTokens.ramps.brand.step11;
    }
    case "string": {
      return schemeTokens.ramps.success.step11;
    }
    case "comment": {
      return schemeTokens.foregroundMuted;
    }
    case "number": {
      return schemeTokens.ramps.warning.step11;
    }
    case "type": {
      return schemeTokens.ramps.info.step11;
    }
    case "punctuation": {
      return schemeTokens.foregroundMuted;
    }
    default: {
      return undefined;
    }
  }
}

export function CodeBlock(props: CodeBlockProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const { copied, copy } = useClipboard();
  const tactile = useTactileFeedback();

  const [wrapped, setWrapped] = useState(props.wordWrap === true);
  const [expanded, setExpanded] = useState(props.defaultExpanded === true);
  const [wrapHovered, setWrapHovered] = useState(false);
  const [wrapFocused, setWrapFocused] = useState(false);
  const [copyHovered, setCopyHovered] = useState(false);
  const [copyFocused, setCopyFocused] = useState(false);
  const [expandHovered, setExpandHovered] = useState(false);
  const [expandFocused, setExpandFocused] = useState(false);
  const [hoveredLineKey, setHoveredLineKey] = useState<string | null>(null);
  const [selectedRange, setSelectedRange] = useState<{
    readonly start: number;
    readonly end: number;
  } | null>(null);
  const anchorLineRef = useRef<number | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  // `wordWrap` seeds the toggle; follow later changes of the prop instead of ignoring them.
  const [wordWrapProp, setWordWrapProp] = useState(props.wordWrap);
  if (props.wordWrap !== wordWrapProp) {
    setWordWrapProp(props.wordWrap);
    setWrapped(props.wordWrap === true);
  }

  // Line numbers form one tab stop with arrow-key roving, so the gutter is keyboard operable
  // without adding a tab stop per line.
  const [rovingLine, setRovingLine] = useState<number | null>(null);
  const lineTabStopRef = useRef<unknown>(null);
  const pendingLineFocusRef = useRef(false);
  useEffect(() => {
    if (pendingLineFocusRef.current) {
      pendingLineFocusRef.current = false;
      focusDomElement(lineTabStopRef.current);
    }
  }, [rovingLine]);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const lines = useMemo(
    () =>
      parseCodeLines(props.code, {
        highlightLines: props.highlightLines,
        addedLines: props.addedLines,
        removedLines: props.removedLines,
      }),
    [props.code, props.highlightLines, props.addedLines, props.removedLines],
  );

  const canCollapse =
    props.maxLines !== undefined && props.maxLines > 0 && lines.length > props.maxLines;
  const visibleLines = useMemo(() => {
    if (!canCollapse || expanded) {
      return lines;
    }
    return lines.slice(0, props.maxLines);
  }, [canCollapse, expanded, lines, props.maxLines]);

  // Tokenised once per code/language change; hovering a line re-renders every row.
  const tokensByLineKey = useMemo(() => {
    const byKey = new Map<string, readonly CodeSyntaxToken[]>();
    for (const line of lines) {
      if (line.text.length > 0) {
        byKey.set(line.key, tokenizeCodeLine(line.text, props.language));
      }
    }
    return byKey;
  }, [lines, props.language]);

  const tabStopCandidate = rovingLine ?? selectedRange?.start ?? null;
  const tabStopLine =
    tabStopCandidate !== null && visibleLines.some((line) => line.number === tabStopCandidate)
      ? tabStopCandidate
      : (visibleLines[0]?.number ?? null);

  const handleLineNumberClick = useCallback(
    (lineNumber: number, shiftKey: boolean): void => {
      if (shiftKey && anchorLineRef.current !== null) {
        const start = Math.min(anchorLineRef.current, lineNumber);
        const end = Math.max(anchorLineRef.current, lineNumber);
        setSelectedRange({ start, end });
        tactile.trigger("snap");
        return;
      }
      if (selectedRange?.start === lineNumber && selectedRange.end === lineNumber) {
        anchorLineRef.current = null;
        setSelectedRange(null);
        tactile.trigger("selection");
        return;
      }
      anchorLineRef.current = lineNumber;
      setSelectedRange({ start: lineNumber, end: lineNumber });
      tactile.trigger("selection");
    },
    [selectedRange, tactile],
  );

  const handleCopy = useCallback((): void => {
    const textToCopy =
      selectedRange !== null
        ? lines
            .filter(
              (line) => line.number >= selectedRange.start && line.number <= selectedRange.end,
            )
            .map((line) => line.text)
            .join("\n")
        : props.code;
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(textToCopy);
      if (didCopy) {
        tactile.trigger("success");
      }
    };
    void runCopy();
  }, [copy, lines, props.code, selectedRange, tactile]);

  const handleToggleWrap = useCallback((): void => {
    setWrapped((previous) => !previous);
    tactile.trigger("selection");
  }, [tactile]);

  const handleToggleExpand = useCallback((): void => {
    setExpanded((previous) => !previous);
    tactile.trigger("selection");
  }, [tactile]);

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const bodyFont = config.typography.fontFamily[config.typography.roles.body].join(", ");
  const monoFont = config.typography.fontFamily.mono.join(", ");

  let wrapBorderColor = schemeTokens.borderSubtle;
  let wrapBgColor = "transparent";
  let wrapTextColor = schemeTokens.foregroundMuted;
  if (wrapped) {
    wrapBorderColor = schemeTokens.ramps.brand.step7;
    wrapBgColor = schemeTokens.ramps.brand.step3;
    wrapTextColor = schemeTokens.ramps.brand.step11;
  } else if (wrapHovered) {
    wrapBorderColor = schemeTokens.borderStrong;
    wrapBgColor = schemeTokens.ramps.neutral.step3;
    wrapTextColor = schemeTokens.foreground;
  }

  let copyBorderColor = schemeTokens.borderSubtle;
  let copyBgColor = "transparent";
  let copyTextColor = schemeTokens.foregroundMuted;
  if (copied) {
    copyBorderColor = schemeTokens.ramps.success.step7;
    copyBgColor = schemeTokens.ramps.success.step3;
    copyTextColor = schemeTokens.ramps.success.step11;
  } else if (copyHovered) {
    copyBorderColor = schemeTokens.borderStrong;
    copyBgColor = schemeTokens.ramps.neutral.step3;
    copyTextColor = schemeTokens.foreground;
  }
  const showLineNumbers = props.showLineNumbers !== false;
  const showWrapToggle = props.showWrapToggle !== false;
  const copyable = props.copyable !== false;
  const copyLabel = props.copyLabel ?? "Copy";
  const copiedLabel = props.copiedLabel ?? "Copied";
  let activeCopyLabel = copyLabel;
  if (copied) {
    activeCopyLabel = copiedLabel;
  } else if (selectedRange !== null) {
    activeCopyLabel =
      selectedRange.start === selectedRange.end
        ? `${copyLabel} L${String(selectedRange.start)}`
        : `${copyLabel} L${String(selectedRange.start)}–L${String(selectedRange.end)}`;
  }
  const hasDiffMarkers =
    (props.addedLines !== undefined && props.addedLines.length > 0) ||
    (props.removedLines !== undefined && props.removedLines.length > 0);
  const gutterWidth = Math.max(24, String(lines.length).length * 9 + 8);
  const showHeader =
    (props.language !== undefined && props.language.length > 0) ||
    (props.title !== undefined && props.title.length > 0) ||
    showWrapToggle ||
    copyable;

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={tokens.radii.md}
      style={{ overflow: "hidden", ...props.style }}
      testID={props.testId}
      tier="recessed"
    >
      {showHeader ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: "solid",
            borderBottomColor: schemeTokens.borderSubtle,
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            {props.title !== undefined && props.title.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: bodyFont,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                  color: schemeTokens.foreground,
                }}
              >
                {props.title}
              </TextPrimitive>
            ) : null}
            {props.language !== undefined && props.language.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: monoFont,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  color: schemeTokens.foregroundMuted,
                  textTransform: "lowercase",
                }}
                testId={props.testId !== undefined ? `${props.testId}-language` : undefined}
              >
                {props.language}
              </TextPrimitive>
            ) : null}
          </Box>
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            {showWrapToggle ? (
              <PressablePrimitive
                ariaLabel={wrapped ? "Disable word wrap" : "Enable word wrap"}
                ariaPressed={wrapped}
                onBlur={() => {
                  setWrapFocused(false);
                }}
                onFocus={() => {
                  setWrapFocused(shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  setWrapHovered(true);
                }}
                onHoverOut={() => {
                  setWrapHovered(false);
                }}
                onPress={handleToggleWrap}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: wrapBorderColor,
                  backgroundColor: wrapBgColor,
                  color: wrapTextColor,
                  boxShadow: wrapFocused ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: "pointer",
                }}
                testId={props.testId !== undefined ? `${props.testId}-wrap` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: bodyFont,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    color: wrapTextColor,
                  }}
                >
                  Wrap
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {copyable ? (
              <PressablePrimitive
                ariaLabel={activeCopyLabel}
                onBlur={() => {
                  setCopyFocused(false);
                }}
                onFocus={() => {
                  setCopyFocused(shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  setCopyHovered(true);
                }}
                onHoverOut={() => {
                  setCopyHovered(false);
                }}
                onPress={handleCopy}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: copyBorderColor,
                  backgroundColor: copyBgColor,
                  color: copyTextColor,
                  boxShadow: copyFocused ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  animation:
                    copied && !reducedMotion
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both"
                      : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
                type="button"
              >
                {copied ? (
                  <VectorCanvas
                    ariaHidden
                    height={12}
                    paths={[
                      {
                        d: "M2.2 6.4 L4.8 9 L9.8 3.2",
                        fill: "none",
                        stroke: copyTextColor,
                        strokeWidth: config.icons.strokeWidth,
                        strokeLinecap: "round",
                        strokeLinejoin: "round",
                        strokeDasharray: 18,
                        strokeDashoffset: 0,
                        animation: reducedMotion
                          ? undefined
                          : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both",
                      },
                    ]}
                    viewBox="0 0 12 12"
                    width={12}
                  />
                ) : (
                  <Icon color={copyTextColor} name="copy" size={12} />
                )}
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: bodyFont,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    color: copyTextColor,
                  }}
                >
                  {activeCopyLabel}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {copyable ? (
              // Always mounted so the confirmation is announced when its text appears.
              <Box
                ariaLive="polite"
                role="status"
                style={{
                  position: "absolute",
                  width: 1,
                  height: 1,
                  overflow: "hidden",
                  opacity: 0,
                  pointerEvents: "none",
                }}
                testId={props.testId !== undefined ? `${props.testId}-copy-status` : undefined}
              >
                {copied ? copiedLabel : ""}
              </Box>
            ) : null}
          </Box>
        </Box>
      ) : null}

      <Box
        ariaLabel={props.ariaLabel}
        as="pre"
        // Code is always left-to-right; without this an RTL layout reorders punctuation and
        // flips the gutter.
        dir="ltr"
        style={{
          margin: 0,
          paddingBlock: tokens.spacing["3"] ?? 12,
          overflowX: wrapped ? "hidden" : "auto",
          fontFamily: monoFont,
          fontSize: tokens.typography.sm.fontSize,
          lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
          color: schemeTokens.foreground,
        }}
      >
        <Box
          style={{
            display: "block",
            fontFamily: monoFont,
            animation:
              canCollapse && expanded && !reducedMotion
                ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
                : undefined,
          }}
        >
          {visibleLines.map((line) => {
            const lineStyle = resolveCodeLineStyle(tokens, scheme, line.kind);
            const isHovered = hoveredLineKey === line.key;
            const isSelected =
              selectedRange !== null &&
              line.number >= selectedRange.start &&
              line.number <= selectedRange.end;
            let rowBackground = lineStyle.rowStyle.backgroundColor;
            if (isSelected) {
              rowBackground = schemeTokens.ramps.brand.step3;
            } else if (isHovered && line.kind === "normal") {
              rowBackground = schemeTokens.ramps.neutral.step3;
            }
            return (
              <Box
                key={line.key}
                onPointerEnter={() => {
                  setHoveredLineKey(line.key);
                }}
                onPointerLeave={() => {
                  setHoveredLineKey((current) => (current === line.key ? null : current));
                }}
                style={{
                  ...lineStyle.rowStyle,
                  backgroundColor: rowBackground,
                  borderInlineStartWidth: isSelected
                    ? 2
                    : lineStyle.rowStyle.borderInlineStartWidth,
                  borderInlineStartStyle: isSelected
                    ? "solid"
                    : lineStyle.rowStyle.borderInlineStartStyle,
                  borderInlineStartColor: isSelected
                    ? schemeTokens.ramps.brand.step9
                    : lineStyle.rowStyle.borderInlineStartColor,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={
                  props.testId !== undefined
                    ? `${props.testId}-line-${String(line.number)}`
                    : undefined
                }
              >
                {showLineNumbers ? (
                  <Box
                    ariaLabel={`Select line ${String(line.number)}`}
                    as="span"
                    onClick={(event) => {
                      const shift =
                        "shiftKey" in event &&
                        typeof event.shiftKey === "boolean" &&
                        event.shiftKey;
                      handleLineNumberClick(line.number, shift);
                    }}
                    onFocus={() => {
                      setRovingLine(line.number);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleLineNumberClick(line.number, event.shiftKey);
                        return;
                      }
                      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
                        return;
                      }
                      const targetLine = line.number + (event.key === "ArrowDown" ? 1 : -1);
                      if (visibleLines.some((candidate) => candidate.number === targetLine)) {
                        event.preventDefault();
                        pendingLineFocusRef.current = true;
                        setRovingLine(targetLine);
                      }
                    }}
                    ref={line.number === tabStopLine ? lineTabStopRef : undefined}
                    role="button"
                    style={{
                      display: "inline-block",
                      minWidth: gutterWidth,
                      paddingInlineEnd: tokens.spacing["3"] ?? 12,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
                      cursor: "pointer",
                      userSelect: "none",
                      flexShrink: 0,
                    }}
                    tabIndex={line.number === tabStopLine ? 0 : -1}
                    testId={
                      props.testId !== undefined
                        ? `${props.testId}-line-number-${String(line.number)}`
                        : undefined
                    }
                  >
                    {String(line.number)}
                  </Box>
                ) : null}
                {hasDiffMarkers ? (
                  <TextPrimitive
                    as="span"
                    selectable={false}
                    style={{
                      display: "inline-block",
                      width: 14,
                      color: lineStyle.markerColor,
                      flexShrink: 0,
                    }}
                  >
                    {lineStyle.marker}
                  </TextPrimitive>
                ) : null}
                <TextPrimitive
                  as="span"
                  style={{
                    flex: 1,
                    whiteSpace: wrapped ? "pre-wrap" : "pre",
                    wordBreak: wrapped ? "break-word" : "normal",
                  }}
                >
                  {line.text.length > 0
                    ? (tokensByLineKey.get(line.key) ?? []).map((token, tokenIndex) => {
                        const tokenColor = resolveSyntaxTokenColor(token.kind, schemeTokens);
                        if (tokenColor === undefined) {
                          return token.value;
                        }
                        return (
                          <TextPrimitive
                            as="span"
                            key={`${line.key}-tok-${String(tokenIndex)}`}
                            style={{
                              color: tokenColor,
                              fontStyle: token.kind === "comment" ? "italic" : undefined,
                            }}
                          >
                            {token.value}
                          </TextPrimitive>
                        );
                      })
                    : " "}
                </TextPrimitive>
              </Box>
            );
          })}
        </Box>
      </Box>

      {canCollapse ? (
        <Box
          style={{
            display: "flex",
            justifyContent: "center",
            paddingBlock: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: "solid",
            borderTopColor: schemeTokens.borderSubtle,
          }}
        >
          <PressablePrimitive
            ariaExpanded={expanded}
            onBlur={() => {
              setExpandFocused(false);
            }}
            onFocus={() => {
              setExpandFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              setExpandHovered(true);
            }}
            onHoverOut={() => {
              setExpandHovered(false);
            }}
            onPress={handleToggleExpand}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor: expandHovered ? schemeTokens.ramps.brand.step3 : "transparent",
              color: schemeTokens.ramps.brand.step11,
              boxShadow: expandFocused ? focusRingShadow : undefined,
              outline: "none",
              cursor: "pointer",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-expand` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: bodyFont,
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.brand.step11,
              }}
            >
              {expanded ? "Collapse" : `Show all ${String(lines.length)} lines`}
            </TextPrimitive>
            <Box
              ariaHidden
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
            >
              <Icon color={schemeTokens.ramps.brand.step11} name="chevron-down" size={12} />
            </Box>
          </PressablePrimitive>
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
