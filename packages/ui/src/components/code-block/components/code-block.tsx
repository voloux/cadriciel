import { useCallback, useMemo, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  useClipboard,
  VectorCanvas,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { tokenizeCodeLine } from "../../../utils/tokenize-code-line.js";
import { resolveCodeLineStyle } from "../styles/resolve-code-line-style.js";
import { parseCodeLines } from "../utils/parse-code-lines.js";

import type { ReactElement } from "react";

import type { SchemeTokenSet } from "@voloux/tokens";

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
  const haptics = useHaptics({
    enabled: config.interaction.haptics.enabled,
    intensity: config.interaction.haptics.intensity,
  });

  const [wrapped, setWrapped] = useState(props.wordWrap === true);
  const [expanded, setExpanded] = useState(props.defaultExpanded === true);
  const [wrapHovered, setWrapHovered] = useState(false);
  const [wrapFocused, setWrapFocused] = useState(false);
  const [copyHovered, setCopyHovered] = useState(false);
  const [copyFocused, setCopyFocused] = useState(false);
  const [expandHovered, setExpandHovered] = useState(false);
  const [expandFocused, setExpandFocused] = useState(false);
  const [hoveredLineKey, setHoveredLineKey] = useState<string | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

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

  const handleCopy = useCallback((): void => {
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(props.code);
      if (didCopy) {
        haptics.trigger("success");
      }
    };
    void runCopy();
  }, [copy, haptics, props.code]);

  const handleToggleWrap = useCallback((): void => {
    setWrapped((previous) => !previous);
    haptics.trigger("selection");
  }, [haptics]);

  const handleToggleExpand = useCallback((): void => {
    setExpanded((previous) => !previous);
    haptics.trigger("selection");
  }, [haptics]);

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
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
                  fontFamily: config.typography.fontFamily.sans.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: tokens.typography.xs.lineHeight,
                  fontWeight: 500,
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
                  lineHeight: tokens.typography.xs.lineHeight,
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
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: tokens.typography.xs.lineHeight,
                    color: wrapTextColor,
                  }}
                >
                  Wrap
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {copyable ? (
              <PressablePrimitive
                ariaLabel={copied ? copiedLabel : copyLabel}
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
                  <StructuralIcon
                    color={copyTextColor}
                    name="copy"
                    size={12}
                    strokeWidth={config.icons.strokeWidth}
                  />
                )}
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: tokens.typography.xs.lineHeight,
                    color: copyTextColor,
                  }}
                >
                  {copied ? copiedLabel : copyLabel}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
          </Box>
        </Box>
      ) : null}

      <Box
        ariaLabel={props.ariaLabel}
        as="pre"
        style={{
          margin: 0,
          paddingBlock: tokens.spacing["3"] ?? 12,
          overflowX: wrapped ? "hidden" : "auto",
          fontFamily: monoFont,
          fontSize: tokens.typography.sm.fontSize,
          lineHeight: tokens.typography.sm.lineHeight,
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
            const hoverBackground =
              isHovered && line.kind === "normal"
                ? schemeTokens.ramps.neutral.step3
                : lineStyle.rowStyle.backgroundColor;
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
                  backgroundColor: hoverBackground,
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
                  <TextPrimitive
                    as="span"
                    selectable={false}
                    style={{
                      display: "inline-block",
                      minWidth: gutterWidth,
                      paddingRight: tokens.spacing["3"] ?? 12,
                      textAlign: "right",
                      color: schemeTokens.foregroundMuted,
                      flexShrink: 0,
                    }}
                  >
                    {String(line.number)}
                  </TextPrimitive>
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
                    ? tokenizeCodeLine(line.text, props.language).map((token, tokenIndex) => {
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
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: tokens.typography.xs.lineHeight,
                fontWeight: 500,
                color: schemeTokens.ramps.brand.step11,
              }}
            >
              {expanded ? "Collapse" : `Show all ${String(lines.length)} lines`}
            </TextPrimitive>
            <StructuralIcon
              color={schemeTokens.ramps.brand.step11}
              name={expanded ? "chevron-up" : "chevron-down"}
              size={12}
              strokeWidth={config.icons.strokeWidth}
            />
          </PressablePrimitive>
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
