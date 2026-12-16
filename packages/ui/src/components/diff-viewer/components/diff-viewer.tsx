import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useResizeHandle } from "../../../hooks/use-resize-handle.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { tokenizeCodeLine } from "../../../utils/tokenize-code-line.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildDiffRows } from "../utils/build-diff-rows.js";

import type { ReactElement } from "react";

import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { DiffDisplayRow } from "../types/diff-display-row.js";
import type { DiffViewerMode } from "../types/diff-viewer-mode.js";
import type { DiffViewerProps } from "../types/diff-viewer-props.js";

type LineDiffRow = Extract<DiffDisplayRow, { readonly kind: "line" }>;

type SplitDisplayRow =
  | { readonly kind: "folded"; readonly row: Extract<DiffDisplayRow, { readonly kind: "folded" }> }
  | {
      readonly kind: "pair";
      readonly key: string;
      readonly left: LineDiffRow | null;
      readonly right: LineDiffRow | null;
    };

function inferLanguageFromTitle(title: string | undefined): string | undefined {
  if (title === undefined || title.length === 0) {
    return undefined;
  }
  const dotIndex = title.lastIndexOf(".");
  if (dotIndex === -1) {
    return undefined;
  }
  return title.slice(dotIndex + 1);
}

function resolveSyntaxColor(
  kind: "plain" | "keyword" | "string" | "number" | "comment" | "type" | "punctuation",
  schemeTokens: SchemeTokenSet,
): string {
  switch (kind) {
    case "keyword": {
      return schemeTokens.ramps.brand.step11;
    }
    case "string": {
      return schemeTokens.ramps.success.step11;
    }
    case "number": {
      return schemeTokens.ramps.warning.step11;
    }
    case "type": {
      return schemeTokens.ramps.info.step11;
    }
    case "comment":
    case "punctuation": {
      return schemeTokens.foregroundMuted;
    }
    case "plain": {
      return schemeTokens.foreground;
    }
  }
}

function renderHighlightedLine(
  content: string,
  language: string | undefined,
  schemeTokens: SchemeTokenSet,
): ReactElement | string {
  if (content.length === 0) {
    return " ";
  }
  const tokens = tokenizeCodeLine(content, language);
  if (tokens.length === 1 && tokens[0]?.kind === "plain") {
    return content;
  }
  return (
    <>
      {tokens.map((token, idx) => (
        <TextPrimitive
          as="span"
          key={`${String(idx)}-${token.kind}`}
          style={{ color: resolveSyntaxColor(token.kind, schemeTokens) }}
        >
          {token.value}
        </TextPrimitive>
      ))}
    </>
  );
}

function buildSplitDisplayRows(rows: readonly DiffDisplayRow[]): readonly SplitDisplayRow[] {
  const result: SplitDisplayRow[] = [];
  let index = 0;

  while (index < rows.length) {
    const row = rows[index];
    if (row === undefined) {
      index += 1;
      continue;
    }
    if (row.kind === "folded") {
      result.push({ kind: "folded", row });
      index += 1;
      continue;
    }
    if (row.type === "equal") {
      result.push({ kind: "pair", key: row.key, left: row, right: row });
      index += 1;
      continue;
    }

    const removedBatch: LineDiffRow[] = [];
    const addedBatch: LineDiffRow[] = [];

    while (index < rows.length) {
      const candidate = rows[index];
      if (candidate?.kind === "line" && candidate.type === "removed") {
        removedBatch.push(candidate);
        index += 1;
      } else {
        break;
      }
    }

    while (index < rows.length) {
      const candidate = rows[index];
      if (candidate?.kind === "line" && candidate.type === "added") {
        addedBatch.push(candidate);
        index += 1;
      } else {
        break;
      }
    }

    const pairCount = Math.max(removedBatch.length, addedBatch.length);
    for (let offset = 0; offset < pairCount; offset += 1) {
      const left = removedBatch[offset] ?? null;
      const right = addedBatch[offset] ?? null;
      result.push({
        kind: "pair",
        key: `split-${left?.key ?? "empty"}-${right?.key ?? "empty"}-${String(offset)}`,
        left,
        right,
      });
    }
  }

  return result;
}

export function DiffViewer(props: DiffViewerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFont = config.typography.fontFamily.mono.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();

  const [internalMode, setInternalMode] = useState<DiffViewerMode>(props.defaultMode ?? "unified");
  const [expandedFoldIds, setExpandedFoldIds] = useState<ReadonlySet<string>>(() => new Set());
  const [hoveredRowKey, setHoveredRowKey] = useState<string | null>(null);
  const [focusedCommentRowKey, setFocusedCommentRowKey] = useState<string | null>(null);
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [activeHunkIndex, setActiveHunkIndex] = useState<number | null>(null);
  const [commentDragRange, setCommentDragRange] = useState<{
    readonly side: "old" | "new";
    readonly anchorLine: number;
    readonly currentLine: number;
  } | null>(null);
  const commentDragRef = useRef<{
    readonly side: "old" | "new";
    readonly anchorLine: number;
    currentLine: number;
    dragged: boolean;
  } | null>(null);
  const modeGroupRef = useRef<unknown>(null);
  const modeButtonRefs = useRef<Record<DiffViewerMode, unknown>>({ unified: null, split: null });
  const [activeModeElement, setActiveModeElement] = useState<unknown>(null);

  const activeMode = props.mode ?? internalMode;
  const modeIndicator = useSlidingIndicator({
    containerRef: modeGroupRef,
    activeElement: activeModeElement,
    reducedMotion,
  });
  const contextLines = props.contextLines ?? 3;
  const syntaxLanguage = inferLanguageFromTitle(props.title);

  const diffData = useMemo(
    () =>
      buildDiffRows({ before: props.before, after: props.after, contextLines, expandedFoldIds }),
    [contextLines, expandedFoldIds, props.after, props.before],
  );

  const splitDisplayRows = useMemo(() => buildSplitDisplayRows(diffData.rows), [diffData.rows]);

  // Tokenised once per diff: hover and drag state re-render every row, and re-tokenising each
  // line on every pointer move makes large diffs stutter.
  const highlightedLines = useMemo(() => {
    const byRowKey = new Map<string, ReactElement | string>();
    for (const row of diffData.rows) {
      if (row.kind === "line") {
        byRowKey.set(row.key, renderHighlightedLine(row.content, syntaxLanguage, schemeTokens));
      }
    }
    return byRowKey;
  }, [diffData.rows, syntaxLanguage, schemeTokens]);

  const hunkKeys = useMemo((): readonly string[] => {
    const keys: string[] = [];
    let inHunk = false;
    for (const row of diffData.rows) {
      if (row.kind === "line" && row.type !== "equal") {
        if (!inHunk) {
          keys.push(row.key);
          inHunk = true;
        }
      } else {
        inHunk = false;
      }
    }
    return keys;
  }, [diffData.rows]);

  const activeHunkKey =
    activeHunkIndex !== null && activeHunkIndex >= 0 && activeHunkIndex < hunkKeys.length
      ? (hunkKeys[activeHunkIndex] ?? null)
      : null;

  const splitResize = useResizeHandle({
    orientation: "horizontal",
    size: splitPercent * 6,
    defaultSize: 300,
    minSize: 150,
    maxSize: 450,
    step: 15,
    enabled: activeMode === "split",
    formatHud: (px) => {
      const pct = Math.max(25, Math.min(75, Math.round(px / 6)));
      return `${String(pct)}% / ${String(100 - pct)}%`;
    },
    onSizeChange: (nextPx) => {
      setSplitPercent(Math.max(25, Math.min(75, Math.round(nextPx / 6))));
    },
  });

  const handleModeChange = useCallback(
    (nextMode: DiffViewerMode): void => {
      tactile.trigger("selection");
      if (props.mode === undefined) {
        setInternalMode(nextMode);
      }
      setActiveModeElement(modeButtonRefs.current[nextMode]);
      props.onModeChange?.(nextMode);
    },
    [props, tactile],
  );

  const handleExpandFold = useCallback(
    (foldId: string): void => {
      tactile.trigger("selection");
      setExpandedFoldIds((previous) => {
        const next = new Set(previous);
        next.add(foldId);
        return next;
      });
    },
    [tactile],
  );

  const handleViewerKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly altKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      // Leave browser and OS shortcuts (Cmd/Ctrl+P, Ctrl+N, Alt+N...) alone.
      if (hunkKeys.length === 0 || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        const nextIdx =
          activeHunkIndex === null ? 0 : Math.min(hunkKeys.length - 1, activeHunkIndex + 1);
        tactile.trigger(nextIdx === activeHunkIndex ? "boundary" : "selection");
        setActiveHunkIndex(nextIdx);
        return;
      }
      if (event.key === "p" || event.key === "P") {
        event.preventDefault();
        const prevIdx =
          activeHunkIndex === null ? hunkKeys.length - 1 : Math.max(0, activeHunkIndex - 1);
        tactile.trigger(prevIdx === activeHunkIndex ? "boundary" : "selection");
        setActiveHunkIndex(prevIdx);
      }
    },
    [activeHunkIndex, hunkKeys.length, tactile],
  );

  const startCommentDrag = useCallback(
    (side: "old" | "new", lineNumber: number): void => {
      if (props.onAddComment === undefined) {
        return;
      }
      commentDragRef.current = {
        side,
        anchorLine: lineNumber,
        currentLine: lineNumber,
        dragged: false,
      };
      setCommentDragRange({ side, anchorLine: lineNumber, currentLine: lineNumber });
    },
    [props.onAddComment],
  );

  const extendCommentDrag = useCallback(
    (side: "old" | "new", lineNumber: number): void => {
      const drag = commentDragRef.current;
      if (drag === null || drag.side !== side || drag.currentLine === lineNumber) {
        return;
      }
      drag.currentLine = lineNumber;
      drag.dragged = true;
      setCommentDragRange({ side, anchorLine: drag.anchorLine, currentLine: lineNumber });
      tactile.trigger("selection");
    },
    [tactile],
  );

  const finishCommentDrag = useCallback((): void => {
    const drag = commentDragRef.current;
    commentDragRef.current = null;
    setCommentDragRange(null);
    if (drag === null || !drag.dragged || props.onAddComment === undefined) {
      return;
    }
    const minLine = Math.min(drag.anchorLine, drag.currentLine);
    const maxLine = Math.max(drag.anchorLine, drag.currentLine);
    const selectedLines: string[] = [];
    for (const row of diffData.rows) {
      if (row.kind !== "line") {
        continue;
      }
      const lineNum = drag.side === "old" ? row.oldLineNumber : row.newLineNumber;
      if (lineNum !== null && lineNum >= minLine && lineNum <= maxLine) {
        selectedLines.push(row.content);
      }
    }
    tactile.trigger("snap");
    props.onAddComment({ side: drag.side, lineNumber: minLine, content: selectedLines.join("\n") });
  }, [diffData.rows, props, tactile]);

  // Without pointer capture a release outside the viewer never reaches onPointerUp; drop the
  // drag when the pointer leaves so later hovering cannot keep extending a stale selection.
  const cancelCommentDrag = useCallback((): void => {
    if (commentDragRef.current === null) {
      return;
    }
    commentDragRef.current = null;
    setCommentDragRange(null);
  }, []);

  const isLineInCommentDrag = useCallback(
    (side: "old" | "new", lineNumber: number | null): boolean => {
      if (commentDragRange === null || commentDragRange.side !== side || lineNumber === null) {
        return false;
      }
      const minLine = Math.min(commentDragRange.anchorLine, commentDragRange.currentLine);
      const maxLine = Math.max(commentDragRange.anchorLine, commentDragRange.currentLine);
      return lineNumber >= minLine && lineNumber <= maxLine;
    },
    [commentDragRange],
  );

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={tokens.radii.md}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        ...props.style,
      }}
      testID={props.testId}
      tier="recessed"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Diff viewer"}
        onKeyDown={handleViewerKeyDown}
        onPointerCancel={cancelCommentDrag}
        onPointerLeave={cancelCommentDrag}
        onPointerUp={finishCommentDrag}
        role="region"
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
        tabIndex={0}
      >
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
              gap: tokens.spacing["3"] ?? 12,
            }}
          >
            {props.title !== undefined && props.title.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: monoFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.foreground,
                }}
              >
                {props.title}
              </TextPrimitive>
            ) : null}
            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["2"] ?? 8,
              }}
              testId={props.testId !== undefined ? `${props.testId}-stats` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: monoFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.ramps.success.step11,
                }}
              >
                {`+${String(diffData.additions)}`}
              </TextPrimitive>
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: monoFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.ramps.danger.step11,
                }}
              >
                {`-${String(diffData.deletions)}`}
              </TextPrimitive>
            </Box>
          </Box>

          <Box
            ariaLabel="Diff view mode"
            ref={modeGroupRef}
            role="radiogroup"
            style={{
              position: "relative",
              display: "inline-flex",
              flexDirection: "row",
              padding: 3,
              borderRadius: tokens.radii.md,
              backgroundColor: schemeTokens.ramps.neutral.step3,
              gap: 2,
            }}
          >
            <Box
              ariaHidden
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.canvas,
                boxShadow:
                  scheme === "dark"
                    ? "0 1px 2px rgba(0, 0, 0, 0.32)"
                    : "0 1px 2px rgba(0, 0, 0, 0.08)",
                boxSizing: "border-box",
                pointerEvents: "none",
                zIndex: 0,
                opacity: modeIndicator.ready ? 1 : 0,
                transform: modeIndicator.indicatorStyle.transform,
                width: modeIndicator.indicatorStyle.width,
                height: modeIndicator.indicatorStyle.height,
                transition: modeIndicator.indicatorStyle.transition,
              }}
            />
            {(["unified", "split"] as const).map((modeOption) => {
              const selected = activeMode === modeOption;
              return (
                <PressablePrimitive
                  key={modeOption}
                  ariaChecked={selected}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                      event.preventDefault();
                      const nextMode: DiffViewerMode =
                        modeOption === "unified" ? "split" : "unified";
                      handleModeChange(nextMode);
                      focusDomElement(modeButtonRefs.current[nextMode]);
                    }
                  }}
                  onPress={() => {
                    handleModeChange(modeOption);
                  }}
                  ref={(node) => {
                    modeButtonRefs.current[modeOption] = node;
                    if (selected && node !== null && node !== activeModeElement) {
                      setActiveModeElement(node);
                    }
                  }}
                  role="radio"
                  style={{
                    position: "relative",
                    zIndex: 1,
                    display: "inline-flex",
                    alignItems: "center",
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor:
                      selected && !modeIndicator.ready ? schemeTokens.canvas : "transparent",
                    boxShadow:
                      selected && !modeIndicator.ready
                        ? "0 1px 2px rgba(0, 0, 0, 0.14)"
                        : undefined,
                    cursor: "pointer",
                    transition: reducedMotion
                      ? undefined
                      : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-mode-${modeOption}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: sansFont,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(
                        selected
                          ? config.typography.weights.semibold
                          : config.typography.weights.medium,
                      ),
                      color: selected ? schemeTokens.foreground : schemeTokens.foregroundMuted,
                    }}
                  >
                    {modeOption === "unified" ? "Unified" : "Split"}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>
        </Box>

        <Box
          key={activeMode}
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            width: "100%",
            overflowX: "auto",
            fontFamily: monoFont,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
        >
          {activeMode === "split" ? (
            <Box
              ariaLabel="Resize split diff panes"
              ariaValueMax={75}
              ariaValueMin={25}
              ariaValueNow={splitPercent}
              onDoubleClick={splitResize.handlers.onDoubleClick}
              onKeyDown={splitResize.handlers.onKeyDown}
              onLostPointerCapture={splitResize.handlers.onLostPointerCapture}
              onPointerCancel={splitResize.handlers.onPointerCancel}
              onPointerDown={splitResize.handlers.onPointerDown}
              onPointerMove={splitResize.handlers.onPointerMove}
              onPointerUp={splitResize.handlers.onPointerUp}
              role="separator"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                // Centred with calc rather than a physical translateX so it also sits on the
                // pane boundary in RTL.
                insetInlineStart: `calc(${String(splitPercent)}% - ${String(splitResize.hitWidthPx / 2)}px)`,
                width: splitResize.hitWidthPx,
                cursor: "col-resize",
                touchAction: "none",
                zIndex: 3,
              }}
              tabIndex={0}
              testId={props.testId !== undefined ? `${props.testId}-split-divider` : undefined}
            >
              {splitResize.showHud ? (
                <Box
                  ariaLive="polite"
                  role="status"
                  style={{
                    position: "absolute",
                    top: 6,
                    left: "50%",
                    transform: "translateX(-50%)",
                    paddingInline: 6,
                    paddingBlock: 2,
                    borderRadius: tokens.radii.sm,
                    backgroundColor: schemeTokens.scrim,
                    pointerEvents: "none",
                    whiteSpace: "nowrap",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-split-hud` : undefined}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: monoFont,
                      fontSize: 10,
                      fontVariantNumeric: "tabular-nums",
                      color: "#FAFAFA",
                    }}
                  >
                    {splitResize.hudLabel}
                  </TextPrimitive>
                </Box>
              ) : null}
            </Box>
          ) : null}
          {activeMode === "split"
            ? splitDisplayRows.map((entry) => {
                if (entry.kind === "folded") {
                  const { row } = entry;
                  return (
                    <Box
                      key={row.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        backgroundColor: schemeTokens.ramps.neutral.step2,
                        borderWidth: 0,
                        borderTopWidth: 1,
                        borderBottomWidth: 1,
                        borderStyle: "solid",
                        borderColor: schemeTokens.borderSubtle,
                      }}
                    >
                      <PressablePrimitive
                        onPress={() => {
                          handleExpandFold(row.foldId);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: tokens.spacing["1"] ?? 4,
                          paddingInline: tokens.spacing["2"] ?? 8,
                          paddingBlock: 2,
                          borderRadius: tokens.radii.sm,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          cursor: "pointer",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-${row.foldId}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily: sansFont,
                            fontSize: tokens.typography.xs.fontSize,
                            fontWeight: resolveFontWeight(config.typography.weights.medium),
                            color: schemeTokens.ramps.brand.step11,
                          }}
                        >
                          {`Expand ${String(row.hiddenCount)} ${row.hiddenCount === 1 ? "line" : "lines"}`}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                }

                const { left, right } = entry;
                const leftIsRemoved = left?.type === "removed";
                const rightIsAdded = right?.type === "added";
                const isSplitHovered = hoveredRowKey === entry.key;
                const isSplitActiveHunk =
                  activeHunkKey !== null &&
                  (left?.key === activeHunkKey || right?.key === activeHunkKey);

                return (
                  <Box
                    key={entry.key}
                    onPointerEnter={() => {
                      setHoveredRowKey(entry.key);
                      if (left !== null && left.oldLineNumber !== null) {
                        extendCommentDrag("old", left.oldLineNumber);
                      }
                      if (right !== null && right.newLineNumber !== null) {
                        extendCommentDrag("new", right.newLineNumber);
                      }
                    }}
                    onPointerLeave={() => {
                      setHoveredRowKey((prev) => (prev === entry.key ? null : prev));
                    }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: `${String(splitPercent)}% ${String(100 - splitPercent)}%`,
                      width: "100%",
                      outline: isSplitActiveHunk
                        ? `1px solid ${schemeTokens.ramps.brand.step8}`
                        : undefined,
                      backgroundColor: isSplitHovered
                        ? schemeTokens.ramps.neutral.step2
                        : "transparent",
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-split-row` : undefined}
                  >
                    <Box
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        paddingInline: tokens.spacing["2"] ?? 8,
                        backgroundColor: leftIsRemoved
                          ? schemeTokens.ramps.danger.step3
                          : "transparent",
                        borderInlineEndWidth: 1,
                        borderInlineEndStyle: "solid",
                        borderInlineEndColor: schemeTokens.borderSubtle,
                        gap: tokens.spacing["2"] ?? 8,
                      }}
                    >
                      {props.onAddComment !== undefined &&
                      left !== null &&
                      left.oldLineNumber !== null &&
                      leftIsRemoved ? (
                        <PressablePrimitive
                          ariaLabel={`Add comment on removed line ${String(left.oldLineNumber)}`}
                          onBlur={() => {
                            setFocusedCommentRowKey((prev) =>
                              prev === `${entry.key}-old` ? null : prev,
                            );
                          }}
                          onFocus={() => {
                            setFocusedCommentRowKey(`${entry.key}-old`);
                          }}
                          onPress={() => {
                            props.onAddComment?.({
                              side: "old",
                              lineNumber: left.oldLineNumber ?? 1,
                              content: left.content,
                            });
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 18,
                            height: 18,
                            borderRadius: tokens.radii.xs,
                            borderWidth: 0,
                            backgroundColor: schemeTokens.ramps.brand.step3,
                            cursor: "pointer",
                            flexShrink: 0,
                            opacity:
                              isSplitHovered || focusedCommentRowKey === `${entry.key}-old` ? 1 : 0,
                            transition: reducedMotion
                              ? undefined
                              : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-old-${String(left.oldLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <Icon color={schemeTokens.ramps.brand.step11} name="plus-lg" size={10} />
                        </PressablePrimitive>
                      ) : null}
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={{
                          minWidth: 28,
                          textAlign: "right",
                          color: schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {left !== null && left.oldLineNumber !== null
                          ? String(left.oldLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={{
                          width: 12,
                          color: leftIsRemoved
                            ? schemeTokens.ramps.danger.step11
                            : schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {leftIsRemoved ? "-" : " "}
                      </TextPrimitive>
                      <Box dir="ltr" style={{ flex: 1 }}>
                        <TextPrimitive
                          as="span"
                          style={{
                            whiteSpace: "pre",
                            fontFamily: monoFont,
                            color: schemeTokens.foreground,
                          }}
                        >
                          {left !== null ? (highlightedLines.get(left.key) ?? left.content) : ""}
                        </TextPrimitive>
                      </Box>
                    </Box>

                    <Box
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        paddingInline: tokens.spacing["2"] ?? 8,
                        backgroundColor: rightIsAdded
                          ? schemeTokens.ramps.success.step3
                          : "transparent",
                        gap: tokens.spacing["2"] ?? 8,
                      }}
                    >
                      {props.onAddComment !== undefined &&
                      right !== null &&
                      right.newLineNumber !== null ? (
                        <PressablePrimitive
                          ariaLabel={`Add comment on line ${String(right.newLineNumber)}`}
                          onBlur={() => {
                            setFocusedCommentRowKey((prev) =>
                              prev === `${entry.key}-new` ? null : prev,
                            );
                          }}
                          onFocus={() => {
                            setFocusedCommentRowKey(`${entry.key}-new`);
                          }}
                          onPress={() => {
                            props.onAddComment?.({
                              side: "new",
                              lineNumber: right.newLineNumber ?? 1,
                              content: right.content,
                            });
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 18,
                            height: 18,
                            borderRadius: tokens.radii.xs,
                            borderWidth: 0,
                            backgroundColor: schemeTokens.ramps.brand.step3,
                            cursor: "pointer",
                            flexShrink: 0,
                            opacity:
                              isSplitHovered || focusedCommentRowKey === `${entry.key}-new` ? 1 : 0,
                            transition: reducedMotion
                              ? undefined
                              : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-new-${String(right.newLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <Icon color={schemeTokens.ramps.brand.step11} name="plus-lg" size={10} />
                        </PressablePrimitive>
                      ) : null}
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={{
                          minWidth: 28,
                          textAlign: "right",
                          color: schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {right !== null && right.newLineNumber !== null
                          ? String(right.newLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={{
                          width: 12,
                          color: rightIsAdded
                            ? schemeTokens.ramps.success.step11
                            : schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {rightIsAdded ? "+" : " "}
                      </TextPrimitive>
                      <Box dir="ltr" style={{ flex: 1 }}>
                        <TextPrimitive
                          as="span"
                          style={{
                            whiteSpace: "pre",
                            fontFamily: monoFont,
                            color: schemeTokens.foreground,
                          }}
                        >
                          {right !== null ? (highlightedLines.get(right.key) ?? right.content) : ""}
                        </TextPrimitive>
                      </Box>
                    </Box>
                  </Box>
                );
              })
            : diffData.rows.map((row) => {
                if (row.kind === "folded") {
                  return (
                    <Box
                      key={row.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        backgroundColor: schemeTokens.ramps.neutral.step2,
                        borderWidth: 0,
                        borderTopWidth: 1,
                        borderBottomWidth: 1,
                        borderStyle: "solid",
                        borderColor: schemeTokens.borderSubtle,
                      }}
                    >
                      <PressablePrimitive
                        onPress={() => {
                          handleExpandFold(row.foldId);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: tokens.spacing["1"] ?? 4,
                          paddingInline: tokens.spacing["2"] ?? 8,
                          paddingBlock: 2,
                          borderRadius: tokens.radii.sm,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          cursor: "pointer",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-${row.foldId}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily: sansFont,
                            fontSize: tokens.typography.xs.fontSize,
                            fontWeight: resolveFontWeight(config.typography.weights.medium),
                            color: schemeTokens.ramps.brand.step11,
                          }}
                        >
                          {`Expand ${String(row.hiddenCount)} ${row.hiddenCount === 1 ? "line" : "lines"}`}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                }

                let rowBackground = "transparent";
                let marker = " ";
                let markerColor = schemeTokens.foregroundMuted;

                if (row.type === "added") {
                  rowBackground = schemeTokens.ramps.success.step3;
                  marker = "+";
                  markerColor = schemeTokens.ramps.success.step11;
                } else if (row.type === "removed") {
                  rowBackground = schemeTokens.ramps.danger.step3;
                  marker = "-";
                  markerColor = schemeTokens.ramps.danger.step11;
                }

                const commentSide: "old" | "new" = row.newLineNumber !== null ? "new" : "old";
                const commentLineNumber = row.newLineNumber ?? row.oldLineNumber ?? 1;
                const isUnifiedHovered = hoveredRowKey === row.key;
                const isUnifiedActiveHunk = activeHunkKey !== null && row.key === activeHunkKey;
                const isUnifiedDragSelected = isLineInCommentDrag(commentSide, commentLineNumber);
                let effectiveRowBg = rowBackground;
                if (isUnifiedDragSelected) {
                  effectiveRowBg = schemeTokens.ramps.brand.step3;
                } else if (rowBackground === "transparent" && isUnifiedHovered) {
                  effectiveRowBg = schemeTokens.ramps.neutral.step2;
                }

                return (
                  <Box
                    key={row.key}
                    onPointerEnter={() => {
                      setHoveredRowKey(row.key);
                      extendCommentDrag(commentSide, commentLineNumber);
                    }}
                    onPointerLeave={() => {
                      setHoveredRowKey((prev) => (prev === row.key ? null : prev));
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      paddingInline: tokens.spacing["2"] ?? 8,
                      outline: isUnifiedActiveHunk
                        ? `1px solid ${schemeTokens.ramps.brand.step8}`
                        : undefined,
                      backgroundColor: effectiveRowBg,
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                      gap: tokens.spacing["2"] ?? 8,
                    }}
                  >
                    {props.onAddComment !== undefined ? (
                      <PressablePrimitive
                        ariaLabel={
                          commentSide === "old"
                            ? `Add comment on removed line ${String(commentLineNumber)}`
                            : `Add comment on line ${String(commentLineNumber)}`
                        }
                        onBlur={() => {
                          setFocusedCommentRowKey((prev) => (prev === row.key ? null : prev));
                        }}
                        onFocus={() => {
                          setFocusedCommentRowKey(row.key);
                        }}
                        onPressIn={() => {
                          startCommentDrag(commentSide, commentLineNumber);
                        }}
                        onPress={() => {
                          tactile.trigger("selection");
                          props.onAddComment?.({
                            side: commentSide,
                            lineNumber: commentLineNumber,
                            content: row.content,
                          });
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 18,
                          height: 18,
                          borderRadius: tokens.radii.xs,
                          borderWidth: 0,
                          backgroundColor: schemeTokens.ramps.brand.step3,
                          cursor: "pointer",
                          flexShrink: 0,
                          opacity: isUnifiedHovered || focusedCommentRowKey === row.key ? 1 : 0,
                          transition: reducedMotion
                            ? undefined
                            : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-comment-${commentSide}-${String(commentLineNumber)}`
                            : undefined
                        }
                        type="button"
                      >
                        <Icon color={schemeTokens.ramps.brand.step11} name="plus-lg" size={10} />
                      </PressablePrimitive>
                    ) : null}

                    <TextPrimitive
                      as="span"
                      selectable={false}
                      style={{
                        minWidth: 28,
                        textAlign: "right",
                        color: schemeTokens.foregroundMuted,
                        fontFamily: monoFont,
                        fontVariantNumeric: "tabular-nums",
                        flexShrink: 0,
                      }}
                    >
                      {row.oldLineNumber !== null ? String(row.oldLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      selectable={false}
                      style={{
                        minWidth: 28,
                        textAlign: "right",
                        color: schemeTokens.foregroundMuted,
                        fontFamily: monoFont,
                        fontVariantNumeric: "tabular-nums",
                        flexShrink: 0,
                      }}
                    >
                      {row.newLineNumber !== null ? String(row.newLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      selectable={false}
                      style={{
                        width: 12,
                        color: markerColor,
                        fontFamily: monoFont,
                        fontVariantNumeric: "tabular-nums",
                        flexShrink: 0,
                      }}
                    >
                      {marker}
                    </TextPrimitive>
                    {/* Code is always left-to-right, even inside an RTL layout. */}
                    <Box dir="ltr" style={{ flex: 1 }}>
                      <TextPrimitive
                        as="span"
                        style={{
                          whiteSpace: "pre",
                          fontFamily: monoFont,
                          color: schemeTokens.foreground,
                        }}
                      >
                        {highlightedLines.get(row.key) ?? row.content}
                      </TextPrimitive>
                    </Box>
                  </Box>
                );
              })}
        </Box>
      </Box>
    </SurfaceFrame>
  );
}
