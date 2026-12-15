import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { tokenizeCodeLine } from "../../../utils/tokenize-code-line.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildDiffRows } from "../utils/build-diff-rows.js";

import type { ReactElement } from "react";

import type { SchemeTokenSet } from "@voloux/tokens";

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

function focusElementNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

export function DiffViewer(props: DiffViewerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily.sans.join(", ");
  const monoFont = config.typography.fontFamily.mono.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [internalMode, setInternalMode] = useState<DiffViewerMode>(props.defaultMode ?? "unified");
  const [expandedFoldIds, setExpandedFoldIds] = useState<ReadonlySet<string>>(() => new Set());
  const [hoveredRowKey, setHoveredRowKey] = useState<string | null>(null);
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

  const handleModeChange = useCallback(
    (nextMode: DiffViewerMode): void => {
      if (props.mode === undefined) {
        setInternalMode(nextMode);
      }
      setActiveModeElement(modeButtonRefs.current[nextMode]);
      props.onModeChange?.(nextMode);
    },
    [props],
  );

  const handleExpandFold = useCallback((foldId: string): void => {
    setExpandedFoldIds((previous) => {
      const next = new Set(previous);
      next.add(foldId);
      return next;
    });
  }, []);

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
        role="region"
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["2"] ?? 8,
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
                  color: schemeTokens.ramps.danger.step11,
                }}
              >
                {`-${String(diffData.deletions)}`}
              </TextPrimitive>
            </Box>
          </Box>

          <Box
            ref={modeGroupRef}
            role="radiogroup"
            style={{
              position: "relative",
              display: "inline-flex",
              flexDirection: "row",
              gap: tokens.spacing["1"] ?? 4,
            }}
          >
            <Box
              ariaHidden
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.ramps.brand.step7,
                backgroundColor: schemeTokens.ramps.brand.step3,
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
                      focusElementNode(modeButtonRefs.current[nextMode]);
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
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor:
                      selected && !modeIndicator.ready
                        ? schemeTokens.ramps.brand.step7
                        : schemeTokens.borderSubtle,
                    backgroundColor:
                      selected && !modeIndicator.ready
                        ? schemeTokens.ramps.brand.step3
                        : "transparent",
                    cursor: "pointer",
                    transition: reducedMotion
                      ? undefined
                      : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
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
                      color: selected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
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

                return (
                  <Box
                    key={entry.key}
                    onPointerEnter={() => {
                      setHoveredRowKey(entry.key);
                    }}
                    onPointerLeave={() => {
                      setHoveredRowKey((prev) => (prev === entry.key ? null : prev));
                    }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      width: "100%",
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
                        borderRightWidth: 1,
                        borderStyle: "solid",
                        borderRightColor: schemeTokens.borderSubtle,
                        gap: tokens.spacing["2"] ?? 8,
                      }}
                    >
                      {props.onAddComment !== undefined &&
                      left !== null &&
                      left.oldLineNumber !== null &&
                      leftIsRemoved ? (
                        <PressablePrimitive
                          ariaLabel={`Add comment on removed line ${String(left.oldLineNumber)}`}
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
                          }}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-old-${String(left.oldLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <StructuralIcon
                            color={schemeTokens.ramps.brand.step11}
                            name="plus"
                            size={10}
                            strokeWidth={config.icons.strokeWidth}
                          />
                        </PressablePrimitive>
                      ) : null}
                      <TextPrimitive
                        as="span"
                        style={{
                          minWidth: 28,
                          textAlign: "right",
                          color: schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          flexShrink: 0,
                        }}
                      >
                        {left !== null && left.oldLineNumber !== null
                          ? String(left.oldLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        style={{
                          width: 12,
                          color: leftIsRemoved
                            ? schemeTokens.ramps.danger.step11
                            : schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          flexShrink: 0,
                        }}
                      >
                        {leftIsRemoved ? "-" : " "}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        style={{
                          flex: 1,
                          whiteSpace: "pre",
                          fontFamily: monoFont,
                          color: schemeTokens.foreground,
                        }}
                      >
                        {left !== null
                          ? renderHighlightedLine(left.content, syntaxLanguage, schemeTokens)
                          : ""}
                      </TextPrimitive>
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
                          }}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-new-${String(right.newLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <StructuralIcon
                            color={schemeTokens.ramps.brand.step11}
                            name="plus"
                            size={10}
                            strokeWidth={config.icons.strokeWidth}
                          />
                        </PressablePrimitive>
                      ) : null}
                      <TextPrimitive
                        as="span"
                        style={{
                          minWidth: 28,
                          textAlign: "right",
                          color: schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          flexShrink: 0,
                        }}
                      >
                        {right !== null && right.newLineNumber !== null
                          ? String(right.newLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        style={{
                          width: 12,
                          color: rightIsAdded
                            ? schemeTokens.ramps.success.step11
                            : schemeTokens.foregroundMuted,
                          fontFamily: monoFont,
                          flexShrink: 0,
                        }}
                      >
                        {rightIsAdded ? "+" : " "}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        style={{
                          flex: 1,
                          whiteSpace: "pre",
                          fontFamily: monoFont,
                          color: schemeTokens.foreground,
                        }}
                      >
                        {right !== null
                          ? renderHighlightedLine(right.content, syntaxLanguage, schemeTokens)
                          : ""}
                      </TextPrimitive>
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
                const effectiveRowBg =
                  rowBackground === "transparent" && isUnifiedHovered
                    ? schemeTokens.ramps.neutral.step2
                    : rowBackground;

                return (
                  <Box
                    key={row.key}
                    onPointerEnter={() => {
                      setHoveredRowKey(row.key);
                    }}
                    onPointerLeave={() => {
                      setHoveredRowKey((prev) => (prev === row.key ? null : prev));
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      paddingInline: tokens.spacing["2"] ?? 8,
                      backgroundColor: effectiveRowBg,
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                      gap: tokens.spacing["2"] ?? 8,
                    }}
                  >
                    {props.onAddComment !== undefined ? (
                      <PressablePrimitive
                        ariaLabel={`Add comment on line ${String(commentLineNumber)}`}
                        onPress={() => {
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
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-comment-${commentSide}-${String(commentLineNumber)}`
                            : undefined
                        }
                        type="button"
                      >
                        <StructuralIcon
                          color={schemeTokens.ramps.brand.step11}
                          name="plus"
                          size={10}
                          strokeWidth={config.icons.strokeWidth}
                        />
                      </PressablePrimitive>
                    ) : null}

                    <TextPrimitive
                      as="span"
                      style={{
                        minWidth: 28,
                        textAlign: "right",
                        color: schemeTokens.foregroundMuted,
                        fontFamily: monoFont,
                        flexShrink: 0,
                      }}
                    >
                      {row.oldLineNumber !== null ? String(row.oldLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      style={{
                        minWidth: 28,
                        textAlign: "right",
                        color: schemeTokens.foregroundMuted,
                        fontFamily: monoFont,
                        flexShrink: 0,
                      }}
                    >
                      {row.newLineNumber !== null ? String(row.newLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      style={{ width: 12, color: markerColor, fontFamily: monoFont, flexShrink: 0 }}
                    >
                      {marker}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      style={{
                        flex: 1,
                        whiteSpace: "pre",
                        fontFamily: monoFont,
                        color: schemeTokens.foreground,
                      }}
                    >
                      {renderHighlightedLine(row.content, syntaxLanguage, schemeTokens)}
                    </TextPrimitive>
                  </Box>
                );
              })}
        </Box>
      </Box>
    </SurfaceFrame>
  );
}
