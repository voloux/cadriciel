import { useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, Icon, MeasuredView, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { CornerRadiusResolver, TextScaleResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { DiffViewerController } from "../controllers/diff_viewer_controller.js";
import { DiffViewerStyleResolver } from "../styles/diff_viewer_style_resolver.js";

import type { ReactElement } from "react";

import type { DiffViewerMode } from "../types/diff_viewer_mode.js";
import type { DiffViewerProps } from "../types/diff_viewer_props.js";
import type { DiffViewerState } from "../types/diff_viewer_state.js";

export function DiffViewer(props: DiffViewerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();

  const [state, controller] = useMvcController<DiffViewerState, DiffViewerController>(
    () => DiffViewerController.create({ mode: props.mode, defaultMode: props.defaultMode }),
    (activeController) => {
      activeController.syncOptions({ mode: props.mode, defaultMode: props.defaultMode });
    },
  );

  const regionRef = useRef<unknown>(null);
  useFocusRecovery(regionRef);
  const modeGroupRef = useRef<unknown>(null);
  const modeButtonRefs = useRef<Record<DiffViewerMode, unknown>>({ unified: null, split: null });
  const [activeModeElement, setActiveModeElement] = useState<unknown>(null);

  // Two columns of code need room. Without it the lines stand below each other in either mode.
  const canSplit = controller.hasRoomForSplit(TextScaleResolver.resolveRoom(tokens, 480));
  const activeMode = canSplit ? controller.getActiveMode() : "unified";
  const modeIndicator = useSlidingIndicator({
    containerRef: modeGroupRef,
    activeElement: activeModeElement,
    reducedMotion,
  });
  const contextLines = props.contextLines ?? 3;

  const diffData = useMemo(
    () => controller.buildDiffData(props.before, props.after, contextLines, state.expandedFoldIds),
    [contextLines, controller, props.after, props.before, state.expandedFoldIds],
  );

  const splitDisplayRows = useMemo(
    () => controller.buildSplitRows(diffData.rows),
    [controller, diffData.rows],
  );

  const tokenizedLines = useMemo(
    () => controller.tokenizeRows(diffData.rows, props.title),
    [controller, diffData.rows, props.title],
  );

  const hunkKeys = useMemo(
    () => controller.computeHunkKeys(diffData.rows),
    [controller, diffData.rows],
  );

  const activeHunkKey = controller.computeActiveHunkKey(hunkKeys);

  const splitResize = useResizeHandle({
    orientation: "horizontal",
    direction: "ltr",
    size: (state.splitPercent / 100) * state.splitSpan,
    defaultSize: state.splitSpan * 0.5,
    minSize: state.splitSpan * 0.25,
    maxSize: state.splitSpan * 0.75,
    step: state.splitSpan * 0.025,
    enabled: activeMode === "split",
    formatHud: (px) => controller.formatSplitHud(px),
    onSizeChange: (nextPx) => {
      controller.setSplitPercentFromPx(nextPx);
    },
  });

  const styles = DiffViewerStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    lineCount: diffData.lineCount,
    splitPercent: state.splitPercent,
    splitHitWidthPx: splitResize.hitWidthPx,
    reducedMotion,
    style: props.style,
  });

  const renderLineContent = (rowKey: string, content: string): ReactElement | string => {
    if (content.length === 0) {
      return " ";
    }
    const lineTokens = tokenizedLines.get(rowKey);
    if (
      lineTokens === undefined ||
      lineTokens.length === 0 ||
      (lineTokens.length === 1 && lineTokens[0]?.kind === "plain")
    ) {
      return content;
    }
    return (
      <>
        {lineTokens.map((token, idx) => (
          <TextPrimitive
            as="span"
            key={`${String(idx)}-${token.kind}`}
            style={{ color: styles.resolveSyntaxColor(token.kind) }}
          >
            {token.value}
          </TextPrimitive>
        ))}
      </>
    );
  };

  // Keeps the line numbers of rows without a comment button in line with the others.
  const commentSpacer =
    props.onAddComment === undefined ? null : <Box ariaHidden style={styles.commentSpacerStyle} />;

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
      <Box
        ariaLabel={props.ariaLabel ?? "Diff viewer"}
        focusRing="inside"
        onKeyDown={(event) => {
          controller.handleViewerKeyDown(event, hunkKeys, tactile.trigger);
        }}
        onPointerCancel={() => {
          controller.cancelCommentDrag();
        }}
        onPointerLeave={() => {
          controller.cancelCommentDrag();
        }}
        onPointerUp={() => {
          controller.finishCommentDrag(diffData.rows, props.onAddComment, tactile.trigger);
        }}
        ref={regionRef}
        role="region"
        style={styles.regionStyle}
        tabIndex={0}
      >
        <Box style={styles.headerRowStyle}>
          <Box style={styles.headerLeftStyle}>
            {props.title !== undefined && props.title.length > 0 ? (
              <TextPrimitive as="span" style={styles.titleTextStyle}>
                {props.title}
              </TextPrimitive>
            ) : null}
            <Box
              style={styles.statsGroupStyle}
              testId={props.testId !== undefined ? `${props.testId}-stats` : undefined}
            >
              <TextPrimitive as="span" dir="ltr" style={styles.additionsTextStyle}>
                {`+${String(diffData.additions)}`}
              </TextPrimitive>
              <TextPrimitive as="span" dir="ltr" style={styles.deletionsTextStyle}>
                {`-${String(diffData.deletions)}`}
              </TextPrimitive>
            </Box>
          </Box>

          {canSplit ? (
            <Box
              ariaLabel="Diff view mode"
              ref={modeGroupRef}
              role="radiogroup"
              style={styles.modeGroupStyle}
            >
              <Box
                ariaHidden
                style={{
                  ...styles.modeIndicatorBaseStyle,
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
                      controller.handleModeKeyDown(event, modeOption, modeButtonRefs.current, {
                        onHaptic: tactile.trigger,
                        onModeChange: props.onModeChange,
                        onActiveElementChange: setActiveModeElement,
                      });
                    }}
                    onPress={() => {
                      controller.selectMode(modeOption, {
                        onHaptic: tactile.trigger,
                        onModeChange: props.onModeChange,
                        onActiveElementChange: setActiveModeElement,
                        modeNode: modeButtonRefs.current[modeOption],
                      });
                    }}
                    ref={(node) => {
                      modeButtonRefs.current[modeOption] = node;
                      if (selected && node !== null && node !== activeModeElement) {
                        setActiveModeElement(node);
                      }
                    }}
                    role="radio"
                    style={styles.resolveModeButtonStyle(selected, modeIndicator.ready)}
                    testId={
                      props.testId !== undefined ? `${props.testId}-mode-${modeOption}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span" style={styles.resolveModeButtonTextStyle(selected)}>
                      {modeOption === "unified" ? "Unified" : "Split"}
                    </TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>
          ) : null}
        </Box>

        <MeasuredView
          onMeasure={(rect) => {
            controller.setSplitSpan(rect.width);
          }}
          style={styles.splitSpanStyle}
        />

        {/* Code and its line numbers are always left-to-right, even inside an RTL layout. */}
        <Box dir="ltr" key={activeMode} style={styles.bodyStyle}>
          {activeMode === "split" ? (
            <Box
              ariaLabel="Resize split diff panes"
              ariaValueMax={75}
              ariaValueMin={25}
              ariaValueNow={Math.round(state.splitPercent)}
              focusRing="inside"
              onDoubleClick={splitResize.handlers.onDoubleClick}
              onKeyDown={splitResize.handlers.onKeyDown}
              onLostPointerCapture={splitResize.handlers.onLostPointerCapture}
              onPointerCancel={splitResize.handlers.onPointerCancel}
              onPointerDown={splitResize.handlers.onPointerDown}
              onPointerMove={splitResize.handlers.onPointerMove}
              onPointerUp={splitResize.handlers.onPointerUp}
              role="separator"
              style={styles.splitDividerStyle}
              tabIndex={0}
              testId={props.testId !== undefined ? `${props.testId}-split-divider` : undefined}
            >
              {splitResize.showHud ? (
                <Box
                  ariaLive="polite"
                  role="status"
                  style={styles.splitHudStyle}
                  testId={props.testId !== undefined ? `${props.testId}-split-hud` : undefined}
                >
                  <TextPrimitive as="span" style={styles.splitHudTextStyle}>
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
                    <Box key={row.key} style={styles.foldedRowStyle}>
                      <PressablePrimitive
                        expandHitTarget
                        onPress={() => {
                          controller.expandFold(row.foldId, tactile.trigger);
                        }}
                        style={styles.foldedButtonStyle}
                        testId={
                          props.testId !== undefined ? `${props.testId}-${row.foldId}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive as="span" dir="auto" style={styles.foldedTextStyle}>
                          {`Expand ${String(row.hiddenCount)} ${row.hiddenCount === 1 ? "line" : "lines"}`}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                }

                const { left, right } = entry;
                const leftIsRemoved = left?.type === "removed";
                const rightIsAdded = right?.type === "added";
                const isSplitHovered = state.hoveredRowKey === entry.key;
                const isSplitActiveHunk =
                  activeHunkKey !== null &&
                  (left?.key === activeHunkKey || right?.key === activeHunkKey);

                return (
                  <Box
                    key={entry.key}
                    onPointerEnter={() => {
                      controller.setHoveredRowKey(entry.key);
                      if (left !== null && left.oldLineNumber !== null) {
                        controller.extendCommentDrag("old", left.oldLineNumber, tactile.trigger);
                      }
                      if (right !== null && right.newLineNumber !== null) {
                        controller.extendCommentDrag("new", right.newLineNumber, tactile.trigger);
                      }
                    }}
                    onPointerLeave={() => {
                      controller.clearHoveredRowKey(entry.key);
                    }}
                    style={styles.resolveSplitRowStyle(isSplitActiveHunk, isSplitHovered)}
                    testId={props.testId !== undefined ? `${props.testId}-split-row` : undefined}
                  >
                    <Box style={styles.resolveSplitLeftCellStyle(leftIsRemoved)}>
                      {props.onAddComment !== undefined &&
                      left !== null &&
                      left.oldLineNumber !== null &&
                      leftIsRemoved ? (
                        <PressablePrimitive
                          ariaLabel={`Add comment on removed line ${String(left.oldLineNumber)}`}
                          onBlur={() => {
                            controller.clearFocusedCommentRowKey(`${entry.key}-old`);
                          }}
                          onFocus={() => {
                            controller.setFocusedCommentRowKey(`${entry.key}-old`);
                          }}
                          onPress={() => {
                            props.onAddComment?.({
                              side: "old",
                              lineNumber: left.oldLineNumber ?? 1,
                              content: left.content,
                            });
                          }}
                          style={styles.resolveCommentButtonStyle(
                            isSplitHovered || state.focusedCommentRowKey === `${entry.key}-old`,
                          )}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-old-${String(left.oldLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <Icon
                            color={styles.commentIconColor}
                            name="plus-lg"
                            size={TextScaleResolver.resolve(tokens, 10)}
                          />
                        </PressablePrimitive>
                      ) : (
                        commentSpacer
                      )}
                      <TextPrimitive as="span" selectable={false} style={styles.lineNumberStyle}>
                        {left !== null && left.oldLineNumber !== null
                          ? String(left.oldLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={styles.resolveMarkerStyle(leftIsRemoved ? "removed" : "equal")}
                      >
                        {leftIsRemoved ? "-" : " "}
                      </TextPrimitive>
                      <Box dir="ltr" style={styles.codeCellStyle}>
                        <TextPrimitive as="span" style={styles.codeTextStyle} translate="no">
                          {left !== null ? renderLineContent(left.key, left.content) : ""}
                        </TextPrimitive>
                      </Box>
                    </Box>

                    <Box style={styles.resolveSplitRightCellStyle(rightIsAdded)}>
                      {props.onAddComment !== undefined &&
                      right !== null &&
                      right.newLineNumber !== null ? (
                        <PressablePrimitive
                          ariaLabel={`Add comment on line ${String(right.newLineNumber)}`}
                          onBlur={() => {
                            controller.clearFocusedCommentRowKey(`${entry.key}-new`);
                          }}
                          onFocus={() => {
                            controller.setFocusedCommentRowKey(`${entry.key}-new`);
                          }}
                          onPress={() => {
                            props.onAddComment?.({
                              side: "new",
                              lineNumber: right.newLineNumber ?? 1,
                              content: right.content,
                            });
                          }}
                          style={styles.resolveCommentButtonStyle(
                            isSplitHovered || state.focusedCommentRowKey === `${entry.key}-new`,
                          )}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-comment-new-${String(right.newLineNumber)}`
                              : undefined
                          }
                          type="button"
                        >
                          <Icon
                            color={styles.commentIconColor}
                            name="plus-lg"
                            size={TextScaleResolver.resolve(tokens, 10)}
                          />
                        </PressablePrimitive>
                      ) : (
                        commentSpacer
                      )}
                      <TextPrimitive as="span" selectable={false} style={styles.lineNumberStyle}>
                        {right !== null && right.newLineNumber !== null
                          ? String(right.newLineNumber)
                          : ""}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        selectable={false}
                        style={styles.resolveMarkerStyle(rightIsAdded ? "added" : "equal")}
                      >
                        {rightIsAdded ? "+" : " "}
                      </TextPrimitive>
                      <Box dir="ltr" style={styles.codeCellStyle}>
                        <TextPrimitive as="span" style={styles.codeTextStyle} translate="no">
                          {right !== null ? renderLineContent(right.key, right.content) : ""}
                        </TextPrimitive>
                      </Box>
                    </Box>
                  </Box>
                );
              })
            : diffData.rows.map((row) => {
                if (row.kind === "folded") {
                  return (
                    <Box key={row.key} style={styles.foldedRowStyle}>
                      <PressablePrimitive
                        expandHitTarget
                        onPress={() => {
                          controller.expandFold(row.foldId, tactile.trigger);
                        }}
                        style={styles.foldedButtonStyle}
                        testId={
                          props.testId !== undefined ? `${props.testId}-${row.foldId}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive as="span" dir="auto" style={styles.foldedTextStyle}>
                          {`Expand ${String(row.hiddenCount)} ${row.hiddenCount === 1 ? "line" : "lines"}`}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                }

                let marker = " ";
                if (row.type === "added") {
                  marker = "+";
                } else if (row.type === "removed") {
                  marker = "-";
                }

                const commentSide: "old" | "new" = row.newLineNumber !== null ? "new" : "old";
                const commentLineNumber = row.newLineNumber ?? row.oldLineNumber ?? 1;
                const isUnifiedHovered = state.hoveredRowKey === row.key;
                const isUnifiedActiveHunk = activeHunkKey !== null && row.key === activeHunkKey;
                const isUnifiedDragSelected = controller.isLineInCommentDrag(
                  commentSide,
                  commentLineNumber,
                );

                return (
                  <Box
                    key={row.key}
                    onPointerEnter={() => {
                      controller.setHoveredRowKey(row.key);
                      controller.extendCommentDrag(commentSide, commentLineNumber, tactile.trigger);
                    }}
                    onPointerLeave={() => {
                      controller.clearHoveredRowKey(row.key);
                    }}
                    style={styles.resolveUnifiedRowStyle(
                      row.type,
                      isUnifiedActiveHunk,
                      isUnifiedHovered,
                      isUnifiedDragSelected,
                    )}
                  >
                    {props.onAddComment !== undefined ? (
                      <PressablePrimitive
                        ariaLabel={
                          commentSide === "old"
                            ? `Add comment on removed line ${String(commentLineNumber)}`
                            : `Add comment on line ${String(commentLineNumber)}`
                        }
                        onBlur={() => {
                          controller.clearFocusedCommentRowKey(row.key);
                        }}
                        onFocus={() => {
                          controller.setFocusedCommentRowKey(row.key);
                        }}
                        onPress={() => {
                          tactile.trigger("selection");
                          props.onAddComment?.({
                            side: commentSide,
                            lineNumber: commentLineNumber,
                            content: row.content,
                          });
                        }}
                        onPressIn={() => {
                          controller.startCommentDrag(
                            commentSide,
                            commentLineNumber,
                            props.onAddComment !== undefined,
                          );
                        }}
                        style={styles.resolveCommentButtonStyle(
                          isUnifiedHovered || state.focusedCommentRowKey === row.key,
                        )}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-comment-${commentSide}-${String(commentLineNumber)}`
                            : undefined
                        }
                        type="button"
                      >
                        <Icon
                          color={styles.commentIconColor}
                          name="plus-lg"
                          size={TextScaleResolver.resolve(tokens, 10)}
                        />
                      </PressablePrimitive>
                    ) : null}

                    <TextPrimitive as="span" selectable={false} style={styles.lineNumberStyle}>
                      {row.oldLineNumber !== null ? String(row.oldLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive as="span" selectable={false} style={styles.lineNumberStyle}>
                      {row.newLineNumber !== null ? String(row.newLineNumber) : ""}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      selectable={false}
                      style={styles.resolveMarkerStyle(row.type)}
                    >
                      {marker}
                    </TextPrimitive>
                    <Box dir="ltr" style={styles.codeCellStyle}>
                      <TextPrimitive as="span" style={styles.codeTextStyle} translate="no">
                        {renderLineContent(row.key, row.content)}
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
