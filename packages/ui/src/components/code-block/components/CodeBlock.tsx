import { useCallback, useEffect, useMemo } from "react";

import { useMvcController, isBrowserShortcut } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextPrimitive,
  useClipboard,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { CornerRadiusResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { CodeBlockController } from "../controllers/code_block_controller.js";
import { CodeBlockStyleResolver } from "../styles/code_block_style_resolver.js";

import type { ReactElement } from "react";

import type { CodeBlockProps } from "../types/code_block_props.js";
import type { CodeBlockState } from "../types/code_block_state.js";
import type { CodeBlockStyles } from "../types/code_block_styles.js";

export function CodeBlock(props: CodeBlockProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const { copied, copy } = useClipboard();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<CodeBlockState, CodeBlockController>(
    () =>
      new CodeBlockController({
        language: props.language,
        title: props.title,
        showLineNumbers: props.showLineNumbers,
        addedLinesCount: props.addedLines?.length ?? 0,
        removedLinesCount: props.removedLines?.length ?? 0,
        wordWrap: props.wordWrap,
        showWrapToggle: props.showWrapToggle,
        defaultExpanded: props.defaultExpanded,
        copyable: props.copyable,
        copyLabel: props.copyLabel ?? messages.copy,
        copiedLabel: props.copiedLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        language: props.language,
        title: props.title,
        showLineNumbers: props.showLineNumbers,
        addedLinesCount: props.addedLines?.length ?? 0,
        removedLinesCount: props.removedLines?.length ?? 0,
        wordWrap: props.wordWrap,
        showWrapToggle: props.showWrapToggle,
        defaultExpanded: props.defaultExpanded,
        copyable: props.copyable,
        copyLabel: props.copyLabel ?? messages.copy,
        copiedLabel: props.copiedLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  useEffect(() => {
    controller.flushPendingLineFocus();
  }, [controller, state.rovingLine]);

  const lines = useMemo(
    () =>
      CodeBlockController.parseLines(props.code, {
        highlightLines: props.highlightLines,
        addedLines: props.addedLines,
        removedLines: props.removedLines,
      }),
    [props.code, props.highlightLines, props.addedLines, props.removedLines],
  );

  const canCollapse =
    props.maxLines !== undefined && props.maxLines > 0 && lines.length > props.maxLines;
  const visibleLines = useMemo(() => {
    if (!canCollapse || state.expanded) {
      return lines;
    }
    return lines.slice(0, props.maxLines);
  }, [canCollapse, state.expanded, lines, props.maxLines]);

  // Tokenised once per code/language change; hovering a line re-renders every row.
  const tokensByLineKey = useMemo(
    () => CodeBlockController.tokenizeLines(lines, props.language),
    [lines, props.language],
  );

  const tabStopLine = CodeBlockController.resolveTabStopLine(
    state.rovingLine,
    state.selectedRange,
    visibleLines,
  );

  const assignLineTabStopRef = useCallback(
    (node: unknown): void => {
      controller.setLineTabStopElement(node);
    },
    [controller],
  );

  const handleLineNumberClick = useCallback(
    (lineNumber: number, shiftKey: boolean): void => {
      controller.handleLineNumberClick(lineNumber, shiftKey, (kind) => {
        tactile.trigger(kind);
      });
    },
    [controller, tactile],
  );

  const handleCopy = useCallback((): void => {
    controller.copyCode(lines, props.code, copy, () => {
      tactile.trigger("success");
    });
  }, [controller, copy, lines, props.code, tactile]);

  const handleToggleWrap = useCallback((): void => {
    controller.toggleWrap(() => {
      tactile.trigger("selection");
    });
  }, [controller, tactile]);

  const handleToggleExpand = useCallback((): void => {
    controller.toggleExpand(() => {
      tactile.trigger("selection");
    });
  }, [controller, tactile]);

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const activeCopyLabel = CodeBlockController.resolveActiveCopyLabel(
    copied,
    state.copyLabel,
    state.copiedLabel,
    state.selectedRange,
  );

  const styles = useMemo(
    (): CodeBlockStyles =>
      CodeBlockStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        copied,
        canCollapse,
        lineCount: lines.length,
        style: props.style,
      }),
    [tokens, config, scheme, state, copied, canCollapse, lines.length, props.style],
  );

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={CornerRadiusResolver.fit(
        tokens.radii.md,
        tokens.spacing["3"] ?? 12,
        tokens.spacing["2"] ?? 8,
      )}
      style={styles.frameStyle}
      testID={props.testId}
      tier="recessed"
    >
      {state.showHeader ? (
        <Box style={styles.headerStyle}>
          <Box style={styles.headerGroupStyle}>
            {props.title !== undefined && props.title.length > 0 ? (
              <TextPrimitive as="span" style={styles.titleStyle}>
                {props.title}
              </TextPrimitive>
            ) : null}
            {props.language !== undefined && props.language.length > 0 ? (
              <TextPrimitive
                as="span"
                style={styles.languageStyle}
                testId={props.testId !== undefined ? `${props.testId}-language` : undefined}
              >
                {props.language}
              </TextPrimitive>
            ) : null}
          </Box>
          <Box style={styles.headerGroupStyle}>
            {state.showWrapToggle ? (
              <PressablePrimitive
                ariaLabel={state.wrapped ? "Disable word wrap" : "Enable word wrap"}
                ariaPressed={state.wrapped}
                expandHitTarget
                onBlur={() => {
                  controller.setWrapFocused(false);
                }}
                onFocus={() => {
                  controller.setWrapFocused(shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.setWrapHovered(true);
                }}
                onHoverOut={() => {
                  controller.setWrapHovered(false);
                }}
                onPress={handleToggleWrap}
                style={styles.wrapButtonStyle}
                testId={props.testId !== undefined ? `${props.testId}-wrap` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={styles.wrapTextStyle}>
                  Wrap
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {state.copyable ? (
              <PressablePrimitive
                ariaLabel={activeCopyLabel}
                onBlur={() => {
                  controller.setCopyFocused(false);
                }}
                onFocus={() => {
                  controller.setCopyFocused(shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.setCopyHovered(true);
                }}
                onHoverOut={() => {
                  controller.setCopyHovered(false);
                }}
                onPress={handleCopy}
                style={styles.copyButtonStyle}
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
                        stroke: styles.copyTextColor,
                        strokeWidth: config.icons.strokeWidth,
                        strokeLinecap: "round",
                        strokeLinejoin: "round",
                        strokeDasharray: 18,
                        strokeDashoffset: 0,
                        animation: state.reducedMotion
                          ? undefined
                          : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both",
                      },
                    ]}
                    viewBox="0 0 12 12"
                    width={12}
                  />
                ) : (
                  <Icon color={styles.copyTextColor} name="copy" size="xs" />
                )}
                <TextPrimitive as="span" style={styles.copyTextStyle}>
                  {activeCopyLabel}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {state.copyable ? (
              // Always mounted so the confirmation is announced when its text appears.
              <Box
                ariaLive="polite"
                role="status"
                style={styles.srStatusStyle}
                testId={props.testId !== undefined ? `${props.testId}-copy-status` : undefined}
              >
                {copied ? state.copiedLabel : ""}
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
        style={styles.preStyle}
      >
        <Box style={styles.linesContainerStyle}>
          {visibleLines.map((line) => {
            const lineStyle = CodeBlockStyleResolver.resolveLineStyle(tokens, scheme, line.kind);
            const isHovered = state.hoveredLineKey === line.key;
            const isSelected =
              state.selectedRange !== null &&
              line.number >= state.selectedRange.start &&
              line.number <= state.selectedRange.end;
            let rowBackground = lineStyle.rowStyle.backgroundColor;
            if (isSelected) {
              rowBackground = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
            } else if (isHovered && line.kind === "normal") {
              rowBackground = TonalFillResolver.resolve(schemeTokens);
            }
            return (
              <Box
                key={line.key}
                onPointerEnter={() => {
                  controller.setHoveredLineKey(line.key);
                }}
                onPointerLeave={() => {
                  controller.clearHoveredLineKeyIf(line.key);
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
                  transition: state.reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={
                  props.testId !== undefined
                    ? `${props.testId}-line-${String(line.number)}`
                    : undefined
                }
              >
                {state.showLineNumbers ? (
                  <Box
                    ariaLabel={`Select line ${String(line.number)}`}
                    as="span"
                    onClick={(event) => {
                      handleLineNumberClick(line.number, CodeBlockController.hasShiftKey(event));
                    }}
                    onFocus={() => {
                      controller.setRovingLine(line.number);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleLineNumberClick(line.number, event.shiftKey);
                        return;
                      }
                      if (
                        (event.key !== "ArrowDown" && event.key !== "ArrowUp") ||
                        isBrowserShortcut(event)
                      ) {
                        return;
                      }
                      const targetLine = line.number + (event.key === "ArrowDown" ? 1 : -1);
                      if (controller.moveRovingLine(targetLine, visibleLines)) {
                        event.preventDefault();
                      }
                    }}
                    ref={line.number === tabStopLine ? assignLineTabStopRef : undefined}
                    role="button"
                    style={{
                      ...styles.gutterBaseStyle,
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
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
                {state.hasDiffMarkers ? (
                  <TextPrimitive
                    as="span"
                    selectable={false}
                    style={{ ...styles.diffMarkerBaseStyle, color: lineStyle.markerColor }}
                  >
                    {lineStyle.marker}
                  </TextPrimitive>
                ) : null}
                <TextPrimitive as="span" style={styles.lineTextStyle} translate="no">
                  {line.text.length > 0
                    ? (tokensByLineKey.get(line.key) ?? []).map((token, tokenIndex) => {
                        const tokenColor = CodeBlockStyleResolver.resolveSyntaxTokenColor(
                          token.kind,
                          schemeTokens,
                        );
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
        <Box style={styles.expandFooterStyle}>
          <PressablePrimitive
            ariaExpanded={state.expanded}
            onBlur={() => {
              controller.setExpandFocused(false);
            }}
            onFocus={() => {
              controller.setExpandFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.setExpandHovered(true);
            }}
            onHoverOut={() => {
              controller.setExpandHovered(false);
            }}
            onPress={handleToggleExpand}
            style={styles.expandButtonStyle}
            testId={props.testId !== undefined ? `${props.testId}-expand` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={styles.expandTextStyle}>
              {state.expanded ? "Collapse" : `Show all ${String(lines.length)} lines`}
            </TextPrimitive>
            <Box ariaHidden as="span" style={styles.expandChevronStyle}>
              <Icon color={schemeTokens.ramps.brand.step11} name="chevron-down" size="xs" />
            </Box>
          </PressablePrimitive>
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
