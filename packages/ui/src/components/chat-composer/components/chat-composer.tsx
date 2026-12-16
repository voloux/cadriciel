import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  PressablePrimitive,
  Icon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useLongPress } from "../../../hooks/use-long-press.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveComposerSuggestions } from "../utils/resolve-composer-suggestions.js";

import type { ReactElement } from "react";

import type { ChatComposerProps } from "../types/chat-composer-props.js";
import type { ChatComposerSuggestion } from "../types/chat-composer-suggestion.js";

interface DomEventTargetLike {
  readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
  readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
}

function isDomEventTargetLike(node: unknown): node is DomEventTargetLike {
  return (
    typeof node === "object" &&
    node !== null &&
    "addEventListener" in node &&
    typeof node.addEventListener === "function" &&
    "removeEventListener" in node &&
    typeof node.removeEventListener === "function"
  );
}

function extractFilesFromTransfer(transfer: unknown): readonly File[] {
  if (typeof transfer !== "object" || transfer === null || !("files" in transfer)) {
    return [];
  }
  const list = transfer.files;
  if (typeof list !== "object" || list === null || !("length" in list)) {
    return [];
  }
  const len = typeof list.length === "number" ? list.length : 0;
  const files: File[] = [];
  for (let i = 0; i < len; i += 1) {
    const candidate: unknown = Reflect.get(list, i);
    if (typeof File !== "undefined" && candidate instanceof File) {
      files.push(candidate);
    }
  }
  return files;
}

function isPreventableEvent(event: unknown): event is { readonly preventDefault: () => void } {
  return (
    typeof event === "object" &&
    event !== null &&
    "preventDefault" in event &&
    typeof event.preventDefault === "function"
  );
}

function preventDefaultIfPossible(event: unknown): void {
  if (isPreventableEvent(event)) {
    event.preventDefault();
  }
}

const VOICE_CANCEL_THRESHOLD_PX = 60;

// True while an IME composition is in flight. The web primitive forwards the native KeyboardEvent,
// whose `isComposing` (and Safari's legacy keyCode 229) is not part of the shared key-event type.
function isComposingKeyEvent(event: object): boolean {
  if ("isComposing" in event && event.isComposing === true) {
    return true;
  }
  return "keyCode" in event && event.keyCode === 229;
}

export function ChatComposer(props: ChatComposerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const isRtl = config.layout.direction === "rtl";

  const [internalValue, setInternalValue] = useState(props.defaultValue ?? "");
  const [internalRecording, setInternalRecording] = useState(props.defaultRecording === true);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dismissedText, setDismissedText] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState<boolean>(false);
  const [dragOverFiles, setDragOverFiles] = useState<boolean>(false);
  const [draggingAttachmentIdx, setDraggingAttachmentIdx] = useState<number | null>(null);
  const [dropAttachmentIdx, setDropAttachmentIdx] = useState<number | null>(null);
  const [voiceHoldActive, setVoiceHoldActive] = useState<boolean>(false);
  const [voiceSlideOffset, setVoiceSlideOffset] = useState<number>(0);

  const rootNodeRef = useRef<unknown>(null);
  const voiceHoldActiveRef = useRef<boolean>(false);
  const voiceStartXRef = useRef<number>(0);
  const suppressVoiceClickRef = useRef<boolean>(false);

  const isControlled = props.value !== undefined;
  const currentValue = isControlled ? props.value : internalValue;

  const isRecordingControlled = props.recording !== undefined;
  const isRecording = isRecordingControlled ? props.recording : internalRecording;

  const disabled = props.disabled === true;
  const streaming = props.streaming === true;
  const attachments = useMemo(() => props.attachments ?? [], [props.attachments]);
  const maxRows = Math.max(1, props.maxRows ?? 5);
  const canReorderAttachments =
    props.onReorderAttachments !== undefined &&
    !disabled &&
    config.interaction.dragAndDrop.enabled &&
    attachments.length > 1;

  const computedRows = useMemo(() => {
    const lines = currentValue.split("\n");
    let estimated = 0;
    for (const line of lines) {
      estimated += Math.max(1, Math.ceil((line.length + 1) / 60));
    }
    return Math.min(maxRows, Math.max(1, estimated));
  }, [currentValue, maxRows]);

  const activeSuggestions = useMemo(
    () =>
      resolveComposerSuggestions({
        text: currentValue,
        mentions: props.mentions ?? [],
        commands: props.commands ?? [],
      }),
    [currentValue, props.commands, props.mentions],
  );

  const visibleSuggestions = dismissedText === currentValue ? [] : activeSuggestions;
  const [lastSuggestions, setLastSuggestions] =
    useState<readonly ChatComposerSuggestion[]>(visibleSuggestions);
  if (visibleSuggestions.length > 0 && visibleSuggestions !== lastSuggestions) {
    setLastSuggestions(visibleSuggestions);
  }
  const suggestionsPresence = usePresence(visibleSuggestions.length > 0, {
    exitDurationMs: 140,
    reducedMotion,
  });
  const displaySuggestions = visibleSuggestions.length > 0 ? visibleSuggestions : lastSuggestions;
  const safeHighlightIndex =
    displaySuggestions.length > 0 ? highlightedIndex % displaySuggestions.length : 0;
  const suggestionsListId = useId();
  const hasOpenSuggestions = visibleSuggestions.length > 0;

  const {
    onChange,
    onSend,
    onStop,
    onSelectSuggestion,
    onRecordingChange,
    onFilesAdded,
    onReorderAttachments,
  } = props;

  useEffect(() => {
    const node = rootNodeRef.current;
    if (!isDomEventTargetLike(node) || onFilesAdded === undefined || disabled) {
      return undefined;
    }
    const handleDragOver = (event: unknown): void => {
      preventDefaultIfPossible(event);
      setDragOverFiles(true);
    };
    const handleDragLeave = (): void => {
      setDragOverFiles(false);
    };
    const handleDrop = (event: unknown): void => {
      preventDefaultIfPossible(event);
      setDragOverFiles(false);
      if (typeof event === "object" && event !== null && "dataTransfer" in event) {
        const files = extractFilesFromTransfer(event.dataTransfer);
        if (files.length > 0) {
          tactile.trigger("selection");
          onFilesAdded(files);
        }
      }
    };
    const handlePaste = (event: unknown): void => {
      if (typeof event === "object" && event !== null && "clipboardData" in event) {
        const files = extractFilesFromTransfer(event.clipboardData);
        if (files.length > 0) {
          tactile.trigger("selection");
          onFilesAdded(files);
        }
      }
    };
    node.addEventListener("dragover", handleDragOver);
    node.addEventListener("dragleave", handleDragLeave);
    node.addEventListener("drop", handleDrop);
    node.addEventListener("paste", handlePaste);
    return (): void => {
      node.removeEventListener("dragover", handleDragOver);
      node.removeEventListener("dragleave", handleDragLeave);
      node.removeEventListener("drop", handleDrop);
      node.removeEventListener("paste", handlePaste);
    };
  }, [disabled, onFilesAdded, tactile]);

  const setRecordingState = useCallback(
    (next: boolean): void => {
      if (!isRecordingControlled) {
        setInternalRecording(next);
      }
      onRecordingChange?.(next);
    },
    [isRecordingControlled, onRecordingChange],
  );

  const voiceLongPress = useLongPress({
    enabled: props.enableVoiceNote === true && !disabled,
    moveThresholdPx: 140,
    onLongPress: (point) => {
      voiceHoldActiveRef.current = true;
      setVoiceHoldActive(true);
      voiceStartXRef.current = point.clientX;
      suppressVoiceClickRef.current = true;
      setVoiceSlideOffset(0);
      setRecordingState(true);
    },
  });

  const handleReorderCommit = useCallback(
    (fromIndex: number, toIndex: number): void => {
      setDraggingAttachmentIdx(null);
      setDropAttachmentIdx(null);
      if (
        onReorderAttachments === undefined ||
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= attachments.length ||
        toIndex >= attachments.length
      ) {
        return;
      }
      const nextIds = attachments.map((item) => item.id);
      const [moved] = nextIds.splice(fromIndex, 1);
      if (moved !== undefined) {
        nextIds.splice(toIndex, 0, moved);
        tactile.trigger("snap");
        onReorderAttachments(nextIds);
      }
    },
    [attachments, onReorderAttachments, tactile],
  );

  const updateValue = (next: string): void => {
    setDismissedText(null);
    setHighlightedIndex(0);
    if (!isControlled) {
      setInternalValue(next);
    }
    onChange?.(next);
  };

  const handleSend = (): void => {
    if (disabled || streaming) {
      return;
    }
    const trimmed = currentValue.trim();
    if (trimmed.length === 0 && attachments.length === 0) {
      return;
    }
    onSend?.(currentValue);
    if (!isControlled) {
      setInternalValue("");
    }
  };

  const handleSendOrStop = (): void => {
    if (disabled) {
      return;
    }
    if (streaming) {
      onStop?.();
      return;
    }
    handleSend();
  };

  const handleSelectSuggestion = (suggestion: ChatComposerSuggestion): void => {
    const replaced = currentValue.replace(
      /(^|\s)([@/])([\w-]*)$/,
      `$1${suggestion.trigger}${suggestion.label} `,
    );
    updateValue(replaced);
    onSelectSuggestion?.(suggestion);
  };

  const handleToggleRecording = (): void => {
    if (disabled) {
      return;
    }
    if (suppressVoiceClickRef.current) {
      suppressVoiceClickRef.current = false;
      return;
    }
    tactile.trigger("impactMedium");
    setRecordingState(!isRecording);
  };

  const canSend = !disabled && (currentValue.trim().length > 0 || attachments.length > 0);
  let submitBackground = schemeTokens.ramps.neutral.step4;
  let submitIconColor = schemeTokens.foregroundMuted;
  let submitIconKey = "idle";
  if (streaming) {
    submitBackground = schemeTokens.ramps.danger.step9;
    submitIconColor = schemeTokens.ramps.danger.onSolid;
    submitIconKey = "stop";
  } else if (canSend) {
    submitBackground = schemeTokens.ramps.brand.step9;
    submitIconColor = schemeTokens.ramps.brand.onSolid;
    submitIconKey = "active";
  }

  return (
    <Box
      id={props.id}
      ref={rootNodeRef}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        width: "100%",
        boxSizing: "border-box",
        ...props.style,
      }}
      testId={props.testId}
    >
      {suggestionsPresence.isMounted && displaySuggestions.length > 0 ? (
        <SurfaceFrame
          ariaLabel="Suggestions"
          emphasis="outline"
          id={suggestionsListId}
          radius={tokens.radii.md}
          role="listbox"
          style={{
            position: "absolute",
            bottom: "100%",
            insetInlineStart: 0,
            insetInlineEnd: 0,
            marginBottom: tokens.spacing["1"] ?? 4,
            zIndex: config.layout.zIndex.dropdown,
            display: "flex",
            flexDirection: "column",
            padding: tokens.spacing["1"] ?? 4,
            gap: tokens.spacing["1"] ?? 4,
            transformOrigin: config.layout.direction === "rtl" ? "bottom right" : "bottom left",
            opacity: suggestionsPresence.phase === "entered" ? 1 : 0,
            transform:
              suggestionsPresence.phase === "entered"
                ? "translate3d(0, 0, 0) scale(1)"
                : "translate3d(0, 4px, 0) scale(0.97)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          testID={props.testId !== undefined ? `${props.testId}-suggestions` : undefined}
          tier="floating"
        >
          {displaySuggestions.map((item, idx) => {
            const isHighlighted = idx === safeHighlightIndex;
            return (
              <PressablePrimitive
                key={item.id}
                ariaSelected={isHighlighted}
                id={`${suggestionsListId}-option-${String(idx)}`}
                onPress={() => {
                  handleSelectSuggestion(item);
                }}
                role="option"
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["2"] ?? 8,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: isHighlighted ? schemeTokens.ramps.brand.step3 : "transparent",
                  cursor: "pointer",
                  textAlign: "start",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-suggestion-${item.id}` : undefined
                }
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: isHighlighted
                      ? schemeTokens.ramps.brand.step11
                      : schemeTokens.foreground,
                  }}
                >
                  {`${item.trigger}${item.label}`}
                </TextPrimitive>
                {item.description !== undefined && item.description.length > 0 ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: sansFont,
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {item.description}
                  </TextPrimitive>
                ) : null}
              </PressablePrimitive>
            );
          })}
        </SurfaceFrame>
      ) : null}

      <SurfaceFrame
        emphasis="outline"
        focused={inputFocused || dragOverFiles}
        radius={tokens.radii.lg}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          padding: tokens.spacing["3"] ?? 12,
          borderColor: dragOverFiles ? schemeTokens.ramps.brand.step9 : undefined,
        }}
        tier="raised"
        tone={dragOverFiles ? "brand" : "neutral"}
      >
        {attachments.length > 0 ? (
          <Box
            onPointerUp={() => {
              if (draggingAttachmentIdx !== null && dropAttachmentIdx !== null) {
                handleReorderCommit(draggingAttachmentIdx, dropAttachmentIdx);
              } else {
                setDraggingAttachmentIdx(null);
                setDropAttachmentIdx(null);
              }
            }}
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              gap: tokens.spacing["2"] ?? 8,
            }}
            testId={props.testId !== undefined ? `${props.testId}-attachments` : undefined}
          >
            {attachments.map((attachment, attachmentIdx) => {
              const isDragged = draggingAttachmentIdx === attachmentIdx;
              const isDropTarget =
                dropAttachmentIdx === attachmentIdx &&
                draggingAttachmentIdx !== null &&
                draggingAttachmentIdx !== attachmentIdx;
              return (
                <Box
                  key={attachment.id}
                  onPointerDown={
                    canReorderAttachments
                      ? () => {
                          setDraggingAttachmentIdx(attachmentIdx);
                          setDropAttachmentIdx(attachmentIdx);
                          tactile.trigger("dragStart");
                        }
                      : undefined
                  }
                  onPointerEnter={
                    canReorderAttachments
                      ? () => {
                          if (draggingAttachmentIdx !== null) {
                            setDropAttachmentIdx(attachmentIdx);
                          }
                        }
                      : undefined
                  }
                  onPointerUp={
                    canReorderAttachments
                      ? () => {
                          if (draggingAttachmentIdx !== null) {
                            handleReorderCommit(draggingAttachmentIdx, attachmentIdx);
                          }
                        }
                      : undefined
                  }
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: tokens.radii.md,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: isDropTarget ? schemeTokens.ramps.brand.step9 : "transparent",
                    backgroundColor: schemeTokens.ramps.neutral.step3,
                    opacity: isDragged ? 0.6 : 1,
                    cursor: canReorderAttachments ? "grab" : undefined,
                    userSelect: canReorderAttachments ? "none" : undefined,
                  }}
                  testId={
                    props.testId !== undefined
                      ? `${props.testId}-attachment-${attachment.id}`
                      : undefined
                  }
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: sansFont,
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foreground,
                    }}
                  >
                    {attachment.sizeLabel !== undefined && attachment.sizeLabel.length > 0
                      ? `${attachment.name} (${attachment.sizeLabel})`
                      : attachment.name}
                  </TextPrimitive>
                  {props.onRemoveAttachment !== undefined ? (
                    <PressablePrimitive
                      ariaLabel={`Remove ${attachment.name}`}
                      onPress={() => {
                        props.onRemoveAttachment?.(attachment.id);
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 2,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        cursor: "pointer",
                      }}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-remove-attachment-${attachment.id}`
                          : undefined
                      }
                      type="button"
                    >
                      <Icon color={schemeTokens.foregroundMuted} name="x-lg" size={12} />
                    </PressablePrimitive>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        ) : null}

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "flex-end",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <TextInputPrimitive
            // Focus stays in the textarea while arrows move the highlight, so the highlighted
            // option is exposed through aria-activedescendant.
            ariaActiveDescendant={
              hasOpenSuggestions
                ? `${suggestionsListId}-option-${String(safeHighlightIndex)}`
                : undefined
            }
            ariaControls={hasOpenSuggestions ? suggestionsListId : undefined}
            ariaLabel={props.ariaLabel ?? "Message input"}
            disabled={disabled}
            multiline
            onBlur={() => {
              setInputFocused(false);
            }}
            onChangeText={updateValue}
            onFocus={() => {
              setInputFocused(true);
            }}
            onKeyDown={(event) => {
              // Enter (and arrows) belong to the IME while a composition is open; acting on them
              // would send a half-composed message.
              if (isComposingKeyEvent(event)) {
                return;
              }
              if (visibleSuggestions.length > 0) {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setHighlightedIndex((prev) => (prev + 1) % visibleSuggestions.length);
                  return;
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setHighlightedIndex(
                    (prev) => (prev - 1 + visibleSuggestions.length) % visibleSuggestions.length,
                  );
                  return;
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setDismissedText(currentValue);
                  return;
                }
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  const selected = visibleSuggestions[safeHighlightIndex];
                  if (selected !== undefined) {
                    handleSelectSuggestion(selected);
                  }
                  return;
                }
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (!streaming) {
                  handleSend();
                }
              }
            }}
            placeholder={props.placeholder ?? "Write a message..."}
            rows={computedRows}
            style={{
              flex: 1,
              fontFamily: sansFont,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              height: computedRows * tokens.typography.sm.lineHeight,
              color: schemeTokens.foreground,
              backgroundColor: "transparent",
              borderWidth: 0,
              outline: "none",
              transition: reducedMotion
                ? undefined
                : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
            value={currentValue}
          />

          {props.enableVoiceNote === true ? (
            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["2"] ?? 8,
              }}
            >
              {voiceHoldActive && isRecording ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                    whiteSpace: "nowrap",
                    transform:
                      voiceSlideOffset !== 0
                        ? `translate3d(${String(voiceSlideOffset)}px, 0, 0)`
                        : undefined,
                  }}
                >
                  Slide left to cancel
                </TextPrimitive>
              ) : null}
              <Box
                onPointerCancel={(event) => {
                  voiceLongPress.handlers.onPointerCancel(event);
                  if (voiceHoldActiveRef.current) {
                    voiceHoldActiveRef.current = false;
                    setVoiceHoldActive(false);
                    setVoiceSlideOffset(0);
                    tactile.trigger("warningError");
                    setRecordingState(false);
                  }
                }}
                onPointerDown={voiceLongPress.handlers.onPointerDown}
                onPointerMove={(event) => {
                  voiceLongPress.handlers.onPointerMove(event);
                  if (!voiceHoldActiveRef.current) {
                    return;
                  }
                  const rawDx = event.clientX - voiceStartXRef.current;
                  const signedDx = isRtl ? -rawDx : rawDx;
                  if (signedDx <= -VOICE_CANCEL_THRESHOLD_PX) {
                    voiceHoldActiveRef.current = false;
                    setVoiceHoldActive(false);
                    setVoiceSlideOffset(0);
                    tactile.trigger("warningError");
                    setRecordingState(false);
                  } else if (signedDx < 0) {
                    setVoiceSlideOffset(Math.round(signedDx));
                  }
                }}
                onPointerUp={(event) => {
                  voiceLongPress.handlers.onPointerUp(event);
                  if (voiceHoldActiveRef.current) {
                    voiceHoldActiveRef.current = false;
                    setVoiceHoldActive(false);
                    setVoiceSlideOffset(0);
                    setRecordingState(false);
                  }
                }}
                style={{ display: "inline-flex", touchAction: "none" }}
              >
                <PressablePrimitive
                  ariaLabel={isRecording ? "Stop voice recording" : "Start voice recording"}
                  ariaPressed={isRecording}
                  disabled={disabled}
                  onPress={handleToggleRecording}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 34,
                    height: 34,
                    borderRadius: tokens.radii.full,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: isRecording
                      ? schemeTokens.ramps.danger.step7
                      : schemeTokens.borderSubtle,
                    backgroundColor: isRecording ? schemeTokens.ramps.danger.step3 : "transparent",
                    cursor: disabled ? "not-allowed" : "pointer",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-voice` : undefined}
                  type="button"
                >
                  <Icon
                    color={
                      isRecording ? schemeTokens.ramps.danger.step11 : schemeTokens.foregroundMuted
                    }
                    name="mic"
                    size={16}
                  />
                </PressablePrimitive>
              </Box>
            </Box>
          ) : null}

          <PressablePrimitive
            ariaLabel={streaming ? "Stop generating" : "Send message"}
            disabled={!streaming && !canSend}
            onPress={handleSendOrStop}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 34,
              height: 34,
              borderRadius: tokens.radii.full,
              borderWidth: 0,
              backgroundColor: submitBackground,
              cursor: streaming || canSend ? "pointer" : "not-allowed",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-submit` : undefined}
            type="button"
          >
            <Box
              ariaHidden
              as="span"
              key={submitIconKey}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                animation:
                  (streaming || canSend) && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
            >
              <Icon color={submitIconColor} name={streaming ? "stop-fill" : "send"} size={15} />
            </Box>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
