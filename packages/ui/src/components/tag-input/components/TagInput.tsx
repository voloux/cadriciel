import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { NestedEventGuard, isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  DragOwnershipController,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  DomInteractionController,
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { TAG_DRAG_DIRECTIONS } from "../constants/tag_drag_directions.js";
import { TagInputController } from "../controllers/tag_input_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TagActionFeedback } from "../types/tag_action_feedback.js";
import type { TagInputProps } from "../types/tag_input_props.js";
import type { TagInputState } from "../types/tag_input_state.js";
import type { TagKeyEvent } from "../types/tag_key_event.js";

export function TagInput(props: TagInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlled = props.tags !== undefined;
  const emphasis = config.defaults.input.emphasis;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputId = props.id ?? formField?.fieldId ?? `vx-tag-input-${generatedId}`;
  const describedBy = formField?.describedBy;
  const allowDuplicates = props.allowDuplicates === true;
  const delimiters =
    props.delimiters !== undefined && props.delimiters.length > 0
      ? props.delimiters
      : TagInputController.DEFAULT_DELIMITERS;

  const [rejectShaking, setRejectShaking] = useState(false);
  const tactile = useTactileFeedback();
  const chipNodesRef = useRef<Map<number, unknown>>(new Map());
  const pendingTapIndexRef = useRef<number | null>(null);
  const editInputRef = useRef<unknown>(null);
  const editSettledRef = useRef(false);
  const composingRef = useRef(false);
  const editComposingRef = useRef(false);
  const rootRef = useRef<unknown>(null);
  useFocusRecovery(rootRef);
  const isRtl = direction === "rtl";

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<TagInputState, TagInputController>(
    () => new TagInputController(props.tags ?? props.defaultTags ?? [], isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        tags: props.tags,
        disabled: isDisabled,
        invalid: isInvalid,
        maxTags: props.maxTags,
        allowDuplicates,
        delimiters,
        onChange,
      });
    },
  );

  const activeTags = state.tags;
  const {
    draft,
    highlightedIndex,
    feedback,
    focused,
    draggedIndex,
    dropTargetIndex,
    editingIndex,
    editingText,
  } = state;
  useFormFieldValue(activeTags, focused);

  // The inline editor mounts unfocused (focus is still on the chip that received F2 or
  // the double tap), so typing went nowhere and blur-to-commit never fired.
  useEffect(() => {
    if (editingIndex !== null) {
      editSettledRef.current = false;
      DomInteractionController.focusDomElement(editInputRef.current);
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

  const atLimit = props.maxTags !== undefined && activeTags.length >= props.maxTags;
  const canReorder =
    props.reorderable !== false &&
    !isDisabled &&
    config.interaction.dragAndDrop.enabled &&
    activeTags.length > 1;
  const dropPreviewStyle = config.interaction.dragAndDrop.dropPreviewStyle;

  const applyActionFeedback = useCallback(
    (result: TagActionFeedback): void => {
      if (result.rejected) {
        tactile.trigger("warningError");
        if (!reducedMotion) {
          setRejectShaking(true);
        }
      }
      if (result.removed === true) {
        tactile.trigger("impactLight");
      } else if (result.changed) {
        tactile.trigger("selection");
      }
    },
    [reducedMotion, tactile],
  );

  const chipDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      const idx = pendingTapIndexRef.current;
      if (idx !== null && controller.startInlineEdit(idx)) {
        tactile.trigger("selection");
      }
    },
  });

  const handleRemoveTagAtIndex = useCallback(
    (index: number): void => {
      if (controller.handleRemoveTagAtIndex(index)) {
        tactile.trigger("impactLight");
      }
    },
    [controller, tactile],
  );

  // Enter/Escape hand focus back to the chip, which blurs the editor; settle once so
  // that blur does not commit a second time.
  const settleInlineEdit = useCallback(
    (commit: boolean): void => {
      if (editSettledRef.current) {
        return;
      }
      editSettledRef.current = true;
      if (commit) {
        applyActionFeedback(controller.commitInlineEdit());
      } else {
        controller.cancelInlineEdit();
      }
    },
    [applyActionFeedback, controller],
  );

  const handleReorderTag = useCallback(
    (fromIndex: number, toIndex: number): void => {
      const result = controller.handleReorderTag(fromIndex, toIndex, canReorder);
      if (result.boundary === true) {
        tactile.trigger("boundary");
      } else if (result.changed) {
        tactile.trigger("snap");
      }
    },
    [canReorder, controller, tactile],
  );

  const handleTextChange = useCallback(
    (nextText: string): void => {
      if (composingRef.current) {
        controller.setDraft(nextText);
        return;
      }
      applyActionFeedback(controller.handleTextChange(nextText));
    },
    [applyActionFeedback, controller],
  );

  const handleKeyDown = useCallback(
    (event: TagKeyEvent): void => {
      if (composingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      applyActionFeedback(controller.handleKeyDown(event));
    },
    [applyActionFeedback, controller],
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      fontFamily,
    };
    return { ...base, ...given.outer };
  }, [fontFamily, given.outer, tokens.spacing]);

  const frameState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const rejectShakeMs = Math.max(50, Math.round(320 * Math.max(0, config.motion.durationScale)));
  const activeShake =
    shakeAnimation ??
    (rejectShaking && !reducedMotion && config.motion.durationScale > 0
      ? `vx-shake ${String(rejectShakeMs)}ms var(--vx-motion-ease-standard)`
      : undefined);

  const seenTags = new Map<string, number>();

  return (
    <Box ref={rootRef} style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape, true)}
        ref={FieldPressController.observe}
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
          borderWidth: isBorderless ? 0 : undefined,
          cursor: isDisabled ? undefined : "text",
          animation: activeShake,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: frameState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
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
          // A tag that moves on lands behind the tag it is dropped on, one that moves back before it.
          const isDropLineOnRight = (draggedIndex !== null && draggedIndex < tagIndex) !== isRtl;
          const showDropGhost =
            isDropTarget && (dropPreviewStyle === "ghost" || dropPreviewStyle === "slot");

          return (
            <Box
              ariaCurrent={isHighlighted ? true : undefined}
              ariaLabel={tag}
              dataAttributes={NestedEventGuard.PRESS_AREA}
              key={chipKey}
              onClick={(event) => {
                // Its remove button is no part of a double tap on the tag.
                if (isEditing || NestedEventGuard.isFromControl(event)) {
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
                  if (controller.startInlineEdit(tagIndex)) {
                    tactile.trigger("selection");
                  }
                }
              }}
              onLostPointerCapture={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                dragSessionRef.current = null;
                controller.setDragState(null, null);
              }}
              onPointerCancel={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                DomInteractionController.safeReleasePointerCapture(
                  event.currentTarget,
                  session.pointerId,
                );
                dragSessionRef.current = null;
                controller.setDragState(null, null);
              }}
              onPointerDown={(event) => {
                if (
                  !canReorder ||
                  isEditing ||
                  !DragOwnershipController.take(event, "horizontal")
                ) {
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
                  if (DragOwnershipController.isReleased(event)) {
                    dragSessionRef.current = null;
                    return;
                  }
                  const dist = Math.hypot(
                    event.clientX - session.startX,
                    event.clientY - session.startY,
                  );
                  if (dist < config.interaction.dragAndDrop.activationDistancePx) {
                    return;
                  }
                  session.activated = true;
                  DomInteractionController.safeSetPointerCapture(
                    event.currentTarget,
                    session.pointerId,
                  );
                  controller.setDragState(session.fromIndex, dropTargetIndex);
                  tactile.trigger("dragStart");
                }
                const nextDrop = TagInputController.resolveDropIndex(event, {
                  fromIndex: session.fromIndex,
                  tagCount: activeTags.length,
                  chipNodes: chipNodesRef.current,
                  isRtl,
                });
                if (nextDrop !== session.lastDropIndex) {
                  session.lastDropIndex = nextDrop;
                  controller.setDragState(session.fromIndex, nextDrop);
                  tactile.trigger("selection");
                }
              }}
              onPointerUp={(event) => {
                const session = dragSessionRef.current;
                if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                  return;
                }
                if (session.activated) {
                  DomInteractionController.safeReleasePointerCapture(
                    event.currentTarget,
                    session.pointerId,
                  );
                  if (session.lastDropIndex !== session.fromIndex) {
                    handleReorderTag(session.fromIndex, session.lastDropIndex);
                  }
                }
                dragSessionRef.current = null;
                controller.setDragState(null, null);
              }}
              ref={(node) => {
                if (node !== null) {
                  chipNodesRef.current.set(tagIndex, node);
                } else {
                  chipNodesRef.current.delete(tagIndex);
                }
              }}
              role="group"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                opacity: isBeingDragged ? 0.45 : 1,
                cursor: canReorder && !isEditing ? "grab" : undefined,
                touchAction: canReorder && !isEditing ? "pan-y pinch-zoom" : undefined,
                userSelect: canReorder && !isEditing ? "none" : undefined,
                boxShadow: showDropLine
                  ? `${isDropLineOnRight ? "2px" : "-2px"} 0 0 0 ${fieldTokens.ramps.brand.step9}`
                  : undefined,
                borderRadius: showDropLine ? undefined : tokens.radii.sm,
                backgroundColor: showDropGhost
                  ? TonalFillResolver.resolve(fieldTokens, "subtle", "brand")
                  : undefined,
              }}
              swipeDirections={canReorder && !isEditing ? TAG_DRAG_DIRECTIONS : undefined}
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
                  gap: tokens.spacing["1"] ?? 4,
                  paddingBlock: tokens.spacing["0.5"] ?? 2,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  // In a box that fades in, glass would get its blur only at the end.
                  animation: reducedMotion
                    ? undefined
                    : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                tier="raised"
                tone={isHighlighted ? "danger" : "brand"}
              >
                {isEditing ? (
                  <TextInputPrimitive
                    {...literalTextInput}
                    ariaLabel={`Edit tag ${tag}`}
                    enterKeyHint="done"
                    onBlur={() => {
                      if (DomInteractionController.hasLostFocus(editInputRef.current)) {
                        settleInlineEdit(true);
                      }
                    }}
                    onChangeText={(nextValue) => {
                      controller.setEditingText(nextValue);
                    }}
                    onCompositionEnd={() => {
                      editComposingRef.current = false;
                    }}
                    onCompositionStart={() => {
                      editComposingRef.current = true;
                    }}
                    onKeyDown={(event) => {
                      if (editComposingRef.current || isComposingKeyEvent(event)) {
                        return;
                      }
                      if (event.key === "Enter" || event.key === "Escape") {
                        event.preventDefault();
                        settleInlineEdit(event.key === "Enter");
                        DomInteractionController.focusDomElement(
                          chipNodesRef.current.get(tagIndex),
                        );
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
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                      color: fieldTokens.foreground,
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
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                    }}
                  >
                    {tag}
                  </TextPrimitive>
                )}
                <PressablePrimitive
                  ariaLabel={formatMessage(messages.removeItem, { label: tag })}
                  disabled={isDisabled}
                  onPress={() => {
                    handleRemoveTagAtIndex(tagIndex);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    // A comfortable press area that takes no room in the chip.
                    width: TextScaleResolver.resolveRoom(tokens, 24),
                    height: TextScaleResolver.resolveRoom(tokens, 24),
                    marginBlock: -6,
                    marginInline: -6,
                    padding: 0,
                    borderRadius: tokens.radii.full,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    cursor: isDisabled ? "not-allowed" : "pointer",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-remove-${tag}` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size="xs" />
                </PressablePrimitive>
              </SurfaceFrame>
            </Box>
          );
        })}

        <TextInputPrimitive
          {...literalTextInput}
          ariaDescribedBy={describedBy}
          ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
          ariaInvalid={isInvalid}
          ariaLabel={props.ariaLabel ?? "Add tags"}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          enterKeyHint="enter"
          id={inputId}
          onBlur={() => {
            controller.setFocused(false);
            formField?.notifyBlur();
          }}
          onChangeText={handleTextChange}
          onCompositionEnd={(data) => {
            composingRef.current = false;
            applyActionFeedback(controller.handleCompositionEnd(data));
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onFocus={() => {
            controller.setFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={atLimit ? "Tag limit reached" : (props.placeholder ?? "Add tag...")}
          // Read-only rather than disabled at the limit: a disabled field drops focus the
          // moment the last tag is added and Backspace could no longer remove tags.
          readOnly={atLimit}
          style={{
            flex: 1,
            width: "100%",
            minWidth: 100,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            fontFamily,
            fontSize: inputFontSize,
            color: fieldTokens.foreground,
            ...FieldReachStyleResolver.resolve({ end: tokens.spacing["2"] ?? 8, own: 2 }),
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
