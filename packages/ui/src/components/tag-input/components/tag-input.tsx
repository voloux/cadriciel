import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { splitTagCandidates } from "../utils/split-tag-candidates.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TagInputProps } from "../types/tag-input-props.js";

const DEFAULT_DELIMITERS: readonly string[] = [",", "Enter"];

interface TagKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly isComposing?: boolean | undefined;
  readonly preventDefault: () => void;
}

interface MeasurableChipNode {
  readonly getBoundingClientRect: () => { readonly left: number; readonly width: number };
}

function isMeasurableChipNode(value: unknown): value is MeasurableChipNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "getBoundingClientRect" in value &&
    typeof value.getBoundingClientRect === "function"
  );
}

function reorderTagList(
  tags: readonly string[],
  fromIndex: number,
  toIndex: number,
): readonly string[] {
  if (
    fromIndex < 0 ||
    fromIndex >= tags.length ||
    toIndex < 0 ||
    toIndex >= tags.length ||
    fromIndex === toIndex
  ) {
    return tags;
  }
  const next = [...tags];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) {
    return tags;
  }
  next.splice(toIndex, 0, moved);
  return next;
}

export function TagInput(props: TagInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const inputId = props.id ?? formField?.fieldId ?? `vx-tag-input-${generatedId}`;
  const describedBy = formField?.describedBy;
  const allowDuplicates = props.allowDuplicates === true;
  const delimiters =
    props.delimiters !== undefined && props.delimiters.length > 0
      ? props.delimiters
      : DEFAULT_DELIMITERS;

  const [internalTags, setInternalTags] = useState<readonly string[]>(props.defaultTags ?? []);
  const [draft, setDraft] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [rejectShaking, setRejectShaking] = useState(false);
  const [focused, setFocused] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const tactile = useTactileFeedback();
  const chipNodesRef = useRef<Map<number, unknown>>(new Map());
  const pendingTapIndexRef = useRef<number | null>(null);
  const editInputRef = useRef<unknown>(null);
  const editSettledRef = useRef(false);
  const isRtl = config.layout.direction === "rtl";

  // The inline editor mounts unfocused (focus is still on the chip that received F2 or
  // the double tap), so typing went nowhere and blur-to-commit never fired.
  useEffect(() => {
    if (editingIndex !== null) {
      editSettledRef.current = false;
      focusDomElement(editInputRef.current);
    }
  }, [editingIndex]);
  const dragSessionRef = useRef<{
    readonly fromIndex: number;
    readonly pointerId: number;
    readonly startX: number;
    readonly startY: number;
    activated: boolean;
    lastDropIndex: number;
  } | null>(null);

  useEffect(() => {
    if (!rejectShaking) {
      return undefined;
    }
    const scale = Math.max(0, config.motion.durationScale);
    const clearMs = Math.max(50, Math.round(340 * scale));
    const timer = setTimeout(() => {
      setRejectShaking(false);
    }, clearMs);
    return (): void => {
      clearTimeout(timer);
    };
  }, [rejectShaking, config.motion.durationScale]);

  const activeTags = props.tags ?? internalTags;
  const atLimit = props.maxTags !== undefined && activeTags.length >= props.maxTags;
  const canReorder =
    props.reorderable !== false &&
    !isDisabled &&
    config.interaction.dragAndDrop.enabled &&
    activeTags.length > 1;
  const dropPreviewStyle = config.interaction.dragAndDrop.dropPreviewStyle;

  const chipDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      const idx = pendingTapIndexRef.current;
      if (idx !== null && idx >= 0 && idx < activeTags.length) {
        setEditingIndex(idx);
        setEditingText(activeTags[idx] ?? "");
        tactile.trigger("selection");
      }
    },
  });

  const commitTags = useCallback(
    (nextTags: readonly string[]): void => {
      if (props.tags === undefined) {
        setInternalTags(nextTags);
      }
      props.onChange?.(nextTags);
    },
    [props],
  );

  const addCandidates = useCallback(
    (candidates: readonly string[]): void => {
      if (candidates.length === 0) {
        return;
      }

      const nextTags = [...activeTags];
      let nextFeedback: string | null = null;

      for (const rawCandidate of candidates) {
        const candidate = rawCandidate.trim();
        if (candidate.length === 0) {
          continue;
        }
        if (props.maxTags !== undefined && nextTags.length >= props.maxTags) {
          nextFeedback = `Maximum of ${String(props.maxTags)} tags reached`;
          break;
        }
        const isDuplicate = nextTags.some(
          (existing) => existing.toLowerCase() === candidate.toLowerCase(),
        );
        if (!allowDuplicates && isDuplicate) {
          nextFeedback = `Duplicate tag "${candidate}" rejected`;
          continue;
        }
        nextTags.push(candidate);
      }

      setFeedback(nextFeedback);
      if (nextFeedback !== null) {
        tactile.trigger("warningError");
        if (!reducedMotion) {
          setRejectShaking(true);
        }
      }
      setHighlightedIndex(null);
      if (nextTags.length !== activeTags.length) {
        tactile.trigger("selection");
        commitTags(nextTags);
      }
    },
    [activeTags, allowDuplicates, commitTags, props.maxTags, reducedMotion, tactile],
  );

  const handleRemoveTagAtIndex = useCallback(
    (index: number): void => {
      if (isDisabled || index < 0 || index >= activeTags.length) {
        return;
      }
      const nextTags = [...activeTags.slice(0, index), ...activeTags.slice(index + 1)];
      setHighlightedIndex(null);
      setFeedback(null);
      tactile.trigger("impactLight");
      commitTags(nextTags);
    },
    [activeTags, commitTags, isDisabled, tactile],
  );

  const handleCommitInlineEdit = useCallback((): void => {
    if (editingIndex === null) {
      return;
    }
    const trimmed = editingText.trim();
    const targetIdx = editingIndex;
    setEditingIndex(null);
    setEditingText("");

    if (trimmed.length === 0) {
      handleRemoveTagAtIndex(targetIdx);
      return;
    }

    const currentTag = activeTags[targetIdx];
    if (trimmed === currentTag) {
      return;
    }

    const isDuplicate = activeTags.some(
      (existing, idx) => idx !== targetIdx && existing.toLowerCase() === trimmed.toLowerCase(),
    );
    if (!allowDuplicates && isDuplicate) {
      setFeedback(`Duplicate tag "${trimmed}" rejected`);
      tactile.trigger("warningError");
      if (!reducedMotion) {
        setRejectShaking(true);
      }
      return;
    }

    const nextTags = activeTags.map((tag, idx) => (idx === targetIdx ? trimmed : tag));
    setFeedback(null);
    tactile.trigger("selection");
    commitTags(nextTags);
  }, [
    activeTags,
    allowDuplicates,
    commitTags,
    editingIndex,
    editingText,
    handleRemoveTagAtIndex,
    reducedMotion,
    tactile,
  ]);

  // Enter/Escape hand focus back to the chip, which blurs the editor; settle once so
  // that blur does not commit a second time.
  const settleInlineEdit = useCallback(
    (commit: boolean): void => {
      if (editSettledRef.current) {
        return;
      }
      editSettledRef.current = true;
      if (commit) {
        handleCommitInlineEdit();
      } else {
        setEditingIndex(null);
        setEditingText("");
      }
    },
    [handleCommitInlineEdit],
  );

  const handleReorderTag = useCallback(
    (fromIndex: number, toIndex: number): void => {
      if (!canReorder) {
        return;
      }
      if (toIndex < 0 || toIndex >= activeTags.length) {
        tactile.trigger("boundary");
        return;
      }
      if (fromIndex === toIndex) {
        return;
      }
      const nextTags = reorderTagList(activeTags, fromIndex, toIndex);
      tactile.trigger("snap");
      commitTags(nextTags);
    },
    [activeTags, canReorder, commitTags, tactile],
  );

  const resolveDropIndexFromX = useCallback(
    (clientX: number, fallbackIndex: number): number => {
      let target = activeTags.length - 1;
      for (let i = 0; i < activeTags.length; i += 1) {
        const node = chipNodesRef.current.get(i);
        if (isMeasurableChipNode(node)) {
          const rect = node.getBoundingClientRect();
          if (clientX < rect.left + rect.width / 2) {
            target = i;
            break;
          }
        }
      }
      return Number.isFinite(target) ? target : fallbackIndex;
    },
    [activeTags.length],
  );

  const handleTextChange = useCallback(
    (nextText: string): void => {
      if (isDisabled) {
        return;
      }
      setHighlightedIndex(null);
      setFeedback(null);
      const parsed = splitTagCandidates(nextText, delimiters);
      if (parsed.committed.length > 0) {
        addCandidates(parsed.committed);
      }
      setDraft(parsed.remainder);
    },
    [addCandidates, delimiters, isDisabled],
  );

  const handleKeyDown = useCallback(
    (event: TagKeyEvent): void => {
      // Enter/"," while an IME composition is open confirms the candidate, not the tag.
      if (isDisabled || event.isComposing === true) {
        return;
      }
      if (delimiters.includes(event.key)) {
        const candidate = draft.trim();
        if (candidate.length > 0) {
          event.preventDefault();
          addCandidates([candidate]);
          setDraft("");
        }
        return;
      }

      if (event.key === "Backspace" && draft.length === 0 && activeTags.length > 0) {
        event.preventDefault();
        const lastIndex = activeTags.length - 1;
        if (highlightedIndex === lastIndex) {
          tactile.trigger("impactLight");
          commitTags(activeTags.slice(0, -1));
          setHighlightedIndex(null);
        } else {
          setHighlightedIndex(lastIndex);
        }
      }
    },
    [
      activeTags,
      addCandidates,
      commitTags,
      delimiters,
      draft,
      highlightedIndex,
      isDisabled,
      tactile,
    ],
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: 6,
      width: "100%",
      fontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [fontFamily, props.style]);

  let frameState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    frameState = "disabled";
  } else if (focused) {
    frameState = "focus";
  } else if (isInvalid) {
    frameState = "invalid";
  }

  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const rejectShakeMs = Math.max(50, Math.round(320 * Math.max(0, config.motion.durationScale)));
  const activeShake =
    shakeAnimation ??
    (rejectShaking && !reducedMotion && config.motion.durationScale > 0
      ? `vx-shake ${String(rejectShakeMs)}ms var(--vx-motion-ease-standard)`
      : undefined);

  const seenTags = new Map<string, number>();

  return (
    <Box style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        invalid={isInvalid}
        radius={resolveInputRadius(tokens, config.defaults.input.shape, true)}
        state={frameState}
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: tokens.spacing["1.5"] ?? 6,
          minHeight: tokens.controlHeights.md,
          paddingBlock: tokens.spacing["1.5"] ?? 6,
          paddingInline: tokens.spacing["2"] ?? 8,
          boxSizing: "border-box",
          borderWidth: config.defaults.input.borderless && !isInvalid && !focused ? 0 : undefined,
          animation: activeShake,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        {activeTags.map((tag, tagIndex) => {
          const count = seenTags.get(tag) ?? 0;
          seenTags.set(tag, count + 1);
          const chipKey = count === 0 ? tag : `${tag}#${String(count)}`;
          const isHighlighted = highlightedIndex === tagIndex;
          const isEditing = editingIndex === tagIndex;
          const isBeingDragged = draggedIndex === tagIndex;
          const isDropTarget =
            dropTargetIndex === tagIndex && draggedIndex !== null && draggedIndex !== tagIndex;
          const showDropLine = isDropTarget && dropPreviewStyle === "line";
          const showDropGhost =
            isDropTarget && (dropPreviewStyle === "ghost" || dropPreviewStyle === "slot");

          return (
            <Box
              ariaSelected={isHighlighted}
              key={chipKey}
              onClick={(event) => {
                if (isEditing) {
                  return;
                }
                pendingTapIndexRef.current = tagIndex;
                chipDoubleTap.handleTap({
                  clientX: event.clientX,
                  clientY: event.clientY,
                  currentTarget: event.currentTarget,
                });
              }}
              onKeyDown={(event) => {
                if (isEditing || isDisabled) {
                  return;
                }
                if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
                  event.preventDefault();
                  // Chips flow with the writing direction, so "left" is "next" in RTL.
                  const towardStart = (event.key === "ArrowLeft") !== isRtl;
                  handleReorderTag(tagIndex, towardStart ? tagIndex - 1 : tagIndex + 1);
                  return;
                }
                if (event.key === "F2") {
                  event.preventDefault();
                  setEditingIndex(tagIndex);
                  setEditingText(tag);
                  tactile.trigger("selection");
                }
              }}
              onLostPointerCapture={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                dragSessionRef.current = null;
                setDraggedIndex(null);
                setDropTargetIndex(null);
              }}
              onPointerCancel={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                safeReleasePointerCapture(event.currentTarget, session.pointerId);
                dragSessionRef.current = null;
                setDraggedIndex(null);
                setDropTargetIndex(null);
              }}
              onPointerDown={(event) => {
                if (!canReorder || isEditing) {
                  return;
                }
                const pointerId = event.pointerId ?? 1;
                dragSessionRef.current = {
                  fromIndex: tagIndex,
                  pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  activated: false,
                  lastDropIndex: tagIndex,
                };
              }}
              onPointerMove={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                if (!session.activated) {
                  const dist = Math.hypot(
                    event.clientX - session.startX,
                    event.clientY - session.startY,
                  );
                  if (dist < config.interaction.dragAndDrop.activationDistancePx) {
                    return;
                  }
                  session.activated = true;
                  safeSetPointerCapture(event.currentTarget, session.pointerId);
                  setDraggedIndex(session.fromIndex);
                  tactile.trigger("dragStart");
                }
                const nextDrop = resolveDropIndexFromX(event.clientX, session.fromIndex);
                if (nextDrop !== session.lastDropIndex) {
                  session.lastDropIndex = nextDrop;
                  setDropTargetIndex(nextDrop);
                  tactile.trigger("selection");
                }
              }}
              onPointerUp={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                if (session.activated) {
                  safeReleasePointerCapture(event.currentTarget, session.pointerId);
                  if (session.lastDropIndex !== session.fromIndex) {
                    handleReorderTag(session.fromIndex, session.lastDropIndex);
                  }
                }
                dragSessionRef.current = null;
                setDraggedIndex(null);
                setDropTargetIndex(null);
              }}
              ref={(node) => {
                if (node !== null) {
                  chipNodesRef.current.set(tagIndex, node);
                } else {
                  chipNodesRef.current.delete(tagIndex);
                }
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                opacity: isBeingDragged ? 0.45 : 1,
                cursor: canReorder && !isEditing ? "grab" : undefined,
                boxShadow: showDropLine
                  ? `${isRtl ? "2px" : "-2px"} 0 0 0 ${schemeTokens.ramps.brand.step9}`
                  : undefined,
                borderRadius: showDropGhost ? tokens.radii.sm : undefined,
                backgroundColor: showDropGhost ? schemeTokens.ramps.brand.step3 : undefined,
                animation: reducedMotion
                  ? undefined
                  : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
              tabIndex={isDisabled ? undefined : 0}
              testId={props.testId !== undefined ? `${props.testId}-chip-${tag}` : undefined}
            >
              <SurfaceFrame
                emphasis={isHighlighted ? "solid" : "soft"}
                radius={tokens.radii.sm}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingBlock: 2,
                  paddingInline: 8,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                tier="raised"
                tone={isHighlighted ? "danger" : "brand"}
              >
                {isEditing ? (
                  <TextInputPrimitive
                    ariaLabel={`Edit tag ${tag}`}
                    onBlur={() => {
                      settleInlineEdit(true);
                    }}
                    onChangeText={setEditingText}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === "Escape") {
                        event.preventDefault();
                        settleInlineEdit(event.key === "Enter");
                        focusDomElement(chipNodesRef.current.get(tagIndex));
                      }
                    }}
                    ref={editInputRef}
                    style={{
                      width: Math.max(48, editingText.length * 8 + 16),
                      borderWidth: 0,
                      outline: "none",
                      backgroundColor: "transparent",
                      fontFamily,
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      color: schemeTokens.ramps.neutral.step12,
                      padding: 0,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-edit-${tag}` : undefined}
                    value={editingText}
                  />
                ) : (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                    }}
                  >
                    {tag}
                  </TextPrimitive>
                )}
                <PressablePrimitive
                  ariaLabel={`Remove ${tag}`}
                  disabled={isDisabled}
                  onPress={() => {
                    handleRemoveTagAtIndex(tagIndex);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: 0,
                    margin: 0,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-remove-${tag}` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size={12} />
                </PressablePrimitive>
              </SurfaceFrame>
            </Box>
          );
        })}

        <TextInputPrimitive
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid}
          ariaLabel={props.ariaLabel ?? "Add tags"}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          id={inputId}
          onBlur={() => {
            setFocused(false);
          }}
          onChangeText={handleTextChange}
          onFocus={() => {
            setFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={atLimit ? "Tag limit reached" : (props.placeholder ?? "Add tag...")}
          // Read-only rather than disabled at the limit: a disabled field drops focus the
          // moment the last tag is added and Backspace could no longer remove tags.
          readOnly={atLimit}
          style={{
            flex: 1,
            minWidth: 100,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            fontFamily,
            fontSize: inputFontSize,
            color: schemeTokens.ramps.neutral.step12,
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={draft}
        />
      </SurfaceFrame>

      {feedback !== null ? (
        <Box
          ariaLive="polite"
          role="status"
          style={{
            animation: reducedMotion
              ? undefined
              : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testId={props.testId !== undefined ? `${props.testId}-feedback` : undefined}
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.ramps.danger.step11,
            }}
          >
            {feedback}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
