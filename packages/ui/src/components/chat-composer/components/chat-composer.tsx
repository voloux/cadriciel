import { useMemo, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveComposerSuggestions } from "../utils/resolve-composer-suggestions.js";

import type { ReactElement } from "react";

import type { ChatComposerProps } from "../types/chat-composer-props.js";
import type { ChatComposerSuggestion } from "../types/chat-composer-suggestion.js";

export function ChatComposer(props: ChatComposerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily.sans.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [internalValue, setInternalValue] = useState(props.defaultValue ?? "");
  const [internalRecording, setInternalRecording] = useState(props.defaultRecording === true);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dismissedText, setDismissedText] = useState<string | null>(null);

  const isControlled = props.value !== undefined;
  const currentValue = isControlled ? props.value : internalValue;

  const isRecordingControlled = props.recording !== undefined;
  const isRecording = isRecordingControlled ? props.recording : internalRecording;

  const disabled = props.disabled === true;
  const streaming = props.streaming === true;
  const attachments = props.attachments ?? [];
  const maxRows = Math.max(1, props.maxRows ?? 5);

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

  const { onChange, onSend, onStop, onSelectSuggestion, onRecordingChange } = props;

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
    const next = !isRecording;
    if (!isRecordingControlled) {
      setInternalRecording(next);
    }
    onRecordingChange?.(next);
  };

  const canSend = !disabled && (currentValue.trim().length > 0 || attachments.length > 0);
  let submitBackground = schemeTokens.ramps.neutral.step4;
  let submitIconKey = "idle";
  if (streaming) {
    submitBackground = schemeTokens.ramps.danger.step9;
    submitIconKey = "stop";
  } else if (canSend) {
    submitBackground = schemeTokens.ramps.brand.step9;
    submitIconKey = "active";
  }

  return (
    <Box
      id={props.id}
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
          emphasis="outline"
          radius={tokens.radii.md}
          role="listbox"
          style={{
            position: "absolute",
            bottom: "100%",
            left: 0,
            right: 0,
            marginBottom: tokens.spacing["1"] ?? 4,
            zIndex: config.layout.zIndex.dropdown,
            display: "flex",
            flexDirection: "column",
            padding: tokens.spacing["1"] ?? 4,
            gap: tokens.spacing["1"] ?? 4,
            transformOrigin: "bottom left",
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
                  textAlign: "left",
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
        radius={tokens.radii.lg}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          padding: tokens.spacing["3"] ?? 12,
        }}
        tier="raised"
      >
        {attachments.length > 0 ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              gap: tokens.spacing["2"] ?? 8,
            }}
            testId={props.testId !== undefined ? `${props.testId}-attachments` : undefined}
          >
            {attachments.map((attachment) => (
              <Box
                key={attachment.id}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.md,
                  backgroundColor: schemeTokens.ramps.neutral.step3,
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
                    <StructuralIcon
                      color={schemeTokens.foregroundMuted}
                      name="close"
                      size={12}
                      strokeWidth={config.icons.strokeWidth}
                    />
                  </PressablePrimitive>
                ) : null}
              </Box>
            ))}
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
            ariaLabel={props.ariaLabel ?? "Message input"}
            disabled={disabled}
            multiline
            onChangeText={updateValue}
            onKeyDown={(event) => {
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
              transition: reducedMotion
                ? undefined
                : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
            value={currentValue}
          />

          {props.enableVoiceNote === true ? (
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
              <StructuralIcon
                color={
                  isRecording ? schemeTokens.ramps.danger.step11 : schemeTokens.foregroundMuted
                }
                name="mic"
                size={16}
                strokeWidth={config.icons.strokeWidth}
              />
            </PressablePrimitive>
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
              <StructuralIcon
                color={
                  streaming || canSend
                    ? schemeTokens.ramps.brand.onSolid
                    : schemeTokens.foregroundMuted
                }
                name={streaming ? "stop" : "send"}
                size={15}
                strokeWidth={config.icons.strokeWidth}
              />
            </Box>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
