import { useCallback, useEffect, useId, useMemo, useRef } from "react";

import { isComposingKeyEvent, useMvcController } from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useActiveOptionScroll } from "../../../hooks/use-active-option-scroll/index.js";
import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  AnchoredPanel,
  ComponentTokenOverrideResolver,
  FieldPressController,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  toIdPart,
} from "../../../shared/index.js";
import { chatComposerDefaults } from "../constants/chat_composer_defaults.js";
import { ChatComposerController } from "../controllers/chat_composer_controller.js";
import { ChatComposerStyleResolver } from "../styles/chat_composer_style_resolver.js";

import type { ReactElement } from "react";

import type { ChatComposerProps } from "../types/chat_composer_props.js";
import type { ChatComposerState } from "../types/chat_composer_state.js";

export function ChatComposer(props: ChatComposerProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const { activeTokens: schemeTokens } = useSurfaceContent({
    tier: "raised",
    emphasis: "outline",
    tone: "neutral",
    fill: given.fill,
  });
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const isRtl = useVolouxContext().direction === "rtl";

  const disabled = props.disabled === true;
  const streaming = props.streaming === true;
  const attachments = useMemo(() => props.attachments ?? [], [props.attachments]);
  const mentions = useMemo(() => props.mentions ?? [], [props.mentions]);
  const commands = useMemo(() => props.commands ?? [], [props.commands]);
  const maxRows = Math.max(1, props.maxRows ?? chatComposerDefaults.maxRows);
  const canReorderAttachments =
    props.onReorderAttachments !== undefined &&
    !disabled &&
    config.interaction.dragAndDrop.enabled &&
    attachments.length > 1;

  const [state, controller] = useMvcController<ChatComposerState, ChatComposerController>(
    () =>
      new ChatComposerController({
        value: props.value,
        defaultValue: props.defaultValue ?? "",
        disabled,
        streaming,
        attachments,
        mentions,
        commands,
        recording: props.recording,
        defaultRecording: props.defaultRecording === true,
        maxRows,
        canReorderAttachments,
        reducedMotion,
        isRtl,
      }),
    (activeController) => {
      activeController.syncOptions({
        value: props.value,
        defaultValue: props.defaultValue ?? "",
        disabled,
        streaming,
        attachments,
        mentions,
        commands,
        recording: props.recording,
        defaultRecording: props.defaultRecording === true,
        maxRows,
        canReorderAttachments,
        reducedMotion,
        isRtl,
      });
    },
  );

  const rootNodeRef = useRef<unknown>(null);
  useFocusRecovery(rootNodeRef);
  const composingRef = useRef(false);
  const suggestionsListId = useId();

  const {
    onChange,
    onSend,
    onStop,
    onSelectSuggestion,
    onRecordingChange,
    onFilesAdded,
    onReorderAttachments,
  } = props;

  useEffect(
    () =>
      controller.attachFileDropListeners(rootNodeRef.current, {
        onFilesAdded,
        onHaptic: (haptic) => {
          tactile.trigger(haptic);
        },
      }),
    [controller, disabled, onFilesAdded, tactile],
  );

  const highlightedSuggestion = state.hasOpenSuggestions
    ? state.visibleSuggestions[state.safeHighlightIndex]
    : undefined;
  const activeOptionId =
    highlightedSuggestion === undefined
      ? undefined
      : `${suggestionsListId}-option-${toIdPart(highlightedSuggestion.id)}`;
  useActiveOptionScroll({ containerRef: rootNodeRef, activeOptionId });

  const dismissSuggestions = useCallback((): void => {
    controller.dismissSuggestions();
  }, [controller]);
  useOutsidePress(rootNodeRef, dismissSuggestions, state.hasOpenSuggestions);

  const suggestionsPresence = usePresence(state.hasOpenSuggestions, {
    exitDurationMs: 140,
    reducedMotion: state.reducedMotion,
  });

  const suggestionsPosition = useAnchoredPanel({
    anchorRef: rootNodeRef,
    open: state.hasOpenSuggestions,
    inert: suggestionsPresence.phase === "exiting",
    side: "top",
    offset: tokens.spacing["1"] ?? 4,
    maxHeight: 280,
    zIndex: config.layout.zIndex.dropdown,
  });

  const voiceLongPress = useLongPress({
    enabled: props.enableVoiceNote === true && !disabled,
    moveThresholdPx: 140,
    onLongPress: (point) => {
      controller.startVoiceHold(point.clientX, onRecordingChange);
    },
  });

  const styles = useMemo(
    () =>
      ChatComposerStyleResolver.resolve({
        tokens,
        config,
        schemeTokens,
        state,
        suggestionsEntered: suggestionsPresence.phase === "entered",
        maxRows,
        style: given.outer,
      }),
    [tokens, config, schemeTokens, state, suggestionsPresence.phase, maxRows, given.outer],
  );

  return (
    <Box id={props.id} ref={rootNodeRef} style={styles.rootStyle} testId={props.testId}>
      {suggestionsPresence.isMounted && state.displaySuggestions.length > 0 ? (
        <AnchoredPanel passive position={suggestionsPosition}>
          <Box
            ariaLabel="Suggestions"
            id={suggestionsListId}
            role="listbox"
            style={{
              ...styles.suggestionsPanelStyle,
              transformOrigin: suggestionsPosition.transformOrigin,
            }}
            testId={props.testId !== undefined ? `${props.testId}-suggestions` : undefined}
          >
            <SurfaceFrame
              emphasis="outline"
              radius={ComponentTokenOverrideResolver.resolveRadius(
                tokens,
                "popoverRadius",
                tokens.radii.md,
              )}
              style={{ ...styles.suggestionsFrameStyle, maxHeight: suggestionsPosition.maxHeight }}
              tabIndex={-1}
              tier="floating"
            >
              {state.displaySuggestions.map((item, idx) => {
                const isHighlighted = idx === state.safeHighlightIndex;
                const suggestionStyles = ChatComposerStyleResolver.resolveSuggestionStyles({
                  tokens,
                  config,
                  scheme,
                  isHighlighted,
                });
                return (
                  <PressablePrimitive
                    ariaSelected={isHighlighted}
                    id={`${suggestionsListId}-option-${toIdPart(item.id)}`}
                    key={item.id}
                    onHoverIn={() => {
                      controller.handleSuggestionHover(idx);
                    }}
                    onPress={() => {
                      controller.handleSelectSuggestion(item, { onChange, onSelectSuggestion });
                    }}
                    role="option"
                    style={suggestionStyles.buttonStyle}
                    tabIndex={-1}
                    testId={
                      props.testId !== undefined
                        ? `${props.testId}-suggestion-${item.id}`
                        : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span" dir="auto" style={suggestionStyles.labelStyle}>
                      {`${item.trigger}${item.label}`}
                    </TextPrimitive>
                    {item.description !== undefined && item.description.length > 0 ? (
                      <TextPrimitive as="span" style={suggestionStyles.descriptionStyle}>
                        {item.description}
                      </TextPrimitive>
                    ) : null}
                  </PressablePrimitive>
                );
              })}
            </SurfaceFrame>
          </Box>
        </AnchoredPanel>
      ) : null}

      <SurfaceFrame
        emphasis="outline"
        fill={given.fill}
        focused={state.inputFocused || state.dragOverFiles}
        radius={InputSurfaceStyleResolver.resolveBoxRadius(tokens, "lg", tokens.spacing["3"] ?? 12)}
        ref={FieldPressController.observe}
        state={state.disabled ? "disabled" : "rest"}
        style={{ ...styles.composerFrameStyle, ...given.paint }}
        tier="raised"
        tone={state.dragOverFiles ? "brand" : "neutral"}
      >
        {attachments.length > 0 ? (
          <Box
            onPointerUp={() => {
              if (state.draggingAttachmentIdx !== null && state.dropAttachmentIdx !== null) {
                controller.commitAttachmentReorder(
                  state.draggingAttachmentIdx,
                  state.dropAttachmentIdx,
                  onReorderAttachments,
                  (haptic) => {
                    tactile.trigger(haptic);
                  },
                );
              } else {
                controller.cancelAttachmentDrag();
              }
            }}
            style={styles.attachmentsRowStyle}
            testId={props.testId !== undefined ? `${props.testId}-attachments` : undefined}
          >
            {attachments.map((attachment, attachmentIdx) => {
              const isDragged = state.draggingAttachmentIdx === attachmentIdx;
              const isDropTarget =
                state.dropAttachmentIdx === attachmentIdx &&
                state.draggingAttachmentIdx !== null &&
                state.draggingAttachmentIdx !== attachmentIdx;
              return (
                <Box
                  key={attachment.id}
                  onPointerDown={
                    state.canReorderAttachments
                      ? () => {
                          controller.startAttachmentDrag(attachmentIdx, (haptic) => {
                            tactile.trigger(haptic);
                          });
                        }
                      : undefined
                  }
                  onPointerEnter={
                    state.canReorderAttachments
                      ? () => {
                          controller.hoverAttachmentDrop(attachmentIdx);
                        }
                      : undefined
                  }
                  onPointerUp={
                    state.canReorderAttachments
                      ? () => {
                          if (state.draggingAttachmentIdx !== null) {
                            controller.commitAttachmentReorder(
                              state.draggingAttachmentIdx,
                              attachmentIdx,
                              onReorderAttachments,
                              (haptic) => {
                                tactile.trigger(haptic);
                              },
                            );
                          }
                        }
                      : undefined
                  }
                  style={ChatComposerStyleResolver.resolveAttachmentChipStyle({
                    tokens,
                    schemeTokens,
                    isDragged,
                    isDropTarget,
                    canReorder: state.canReorderAttachments,
                  })}
                  testId={
                    props.testId !== undefined
                      ? `${props.testId}-attachment-${attachment.id}`
                      : undefined
                  }
                >
                  <TextPrimitive as="span" style={styles.attachmentTextStyle}>
                    {attachment.sizeLabel !== undefined && attachment.sizeLabel.length > 0
                      ? `${attachment.name} (${attachment.sizeLabel})`
                      : attachment.name}
                  </TextPrimitive>
                  {props.onRemoveAttachment !== undefined ? (
                    <PressablePrimitive
                      ariaLabel={formatMessage(messages.removeItem, { label: attachment.name })}
                      expandHitTarget
                      onPress={() => {
                        props.onRemoveAttachment?.(attachment.id);
                      }}
                      style={styles.removeAttachmentBtnStyle}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-remove-attachment-${attachment.id}`
                          : undefined
                      }
                      type="button"
                    >
                      <Icon color={styles.mutedColor} name="x-lg" size="xs" />
                    </PressablePrimitive>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        ) : null}

        <Box style={styles.inputRowStyle}>
          <TextInputPrimitive
            ariaActiveDescendant={activeOptionId}
            ariaControls={state.hasOpenSuggestions ? suggestionsListId : undefined}
            ariaLabel={props.ariaLabel ?? "Message input"}
            autoGrow
            disabled={state.disabled}
            enterKeyHint="send"
            multiline
            onBlur={() => {
              controller.setInputFocused(false);
            }}
            onChangeText={(next) => {
              controller.updateValue(next, onChange);
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
            }}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onFocus={() => {
              controller.setInputFocused(true);
            }}
            onKeyDown={(event) => {
              if (composingRef.current || isComposingKeyEvent(event)) {
                return;
              }
              controller.handleInputKeyDown(event, { onChange, onSend, onSelectSuggestion });
            }}
            placeholder={props.placeholder ?? "Write a message..."}
            rows={state.computedRows}
            style={styles.inputStyle}
            testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
            value={state.currentValue}
          />

          {props.enableVoiceNote === true ? (
            <Box style={styles.voiceRowStyle}>
              {state.voiceHoldActive && state.isRecording ? (
                <TextPrimitive as="span" style={styles.voiceCancelHintStyle}>
                  Slide left to cancel
                </TextPrimitive>
              ) : null}
              <Box
                onPointerCancel={(event) => {
                  voiceLongPress.handlers.onPointerCancel(event);
                  controller.endVoiceHold(true, {
                    onRecordingChange,
                    onHaptic: (haptic) => {
                      tactile.trigger(haptic);
                    },
                  });
                }}
                onPointerDown={(event) => {
                  controller.beginVoicePress(event);
                  voiceLongPress.handlers.onPointerDown(event);
                }}
                onPointerMove={(event) => {
                  voiceLongPress.handlers.onPointerMove(event);
                  controller.moveVoiceHold(event.clientX, {
                    onRecordingChange,
                    onHaptic: (haptic) => {
                      tactile.trigger(haptic);
                    },
                  });
                }}
                onPointerUp={(event) => {
                  voiceLongPress.handlers.onPointerUp(event);
                  controller.endVoiceHold(false, { onRecordingChange });
                }}
                style={styles.voiceTouchWrapStyle}
              >
                <PressablePrimitive
                  ariaLabel={state.isRecording ? "Stop voice recording" : "Start voice recording"}
                  ariaPressed={state.isRecording}
                  disabled={state.disabled}
                  onKeyDown={() => {
                    controller.beginVoicePress();
                  }}
                  onPress={() => {
                    controller.toggleRecording(onRecordingChange, (haptic) => {
                      tactile.trigger(haptic);
                    });
                  }}
                  style={styles.voiceButtonStyle}
                  testId={props.testId !== undefined ? `${props.testId}-voice` : undefined}
                  type="button"
                >
                  <Icon color={styles.voiceIconColor} name="mic" size="md" />
                </PressablePrimitive>
              </Box>
            </Box>
          ) : null}

          <PressablePrimitive
            ariaLabel={state.streaming ? "Stop generating" : "Send message"}
            disabled={!state.streaming && !state.canSend}
            onPress={() => {
              controller.handleSendOrStop({ onSend, onStop });
            }}
            style={styles.submitButtonStyle}
            testId={props.testId !== undefined ? `${props.testId}-submit` : undefined}
            type="button"
          >
            <Box ariaHidden as="span" key={styles.submitIconKey} style={styles.submitIconWrapStyle}>
              <Icon
                color={styles.submitIconColor}
                name={state.streaming ? "stop-fill" : "send"}
                size={TextScaleResolver.resolve(tokens, 15)}
              />
            </Box>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
