import { useCallback, useContext, useEffect, useId, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { splitTagCandidates } from "../utils/split-tag-candidates.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { TagInputProps } from "../types/tag-input-props.js";

const DEFAULT_DELIMITERS: readonly string[] = [",", "Enter"];

interface TagKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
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
      if (nextFeedback !== null && !reducedMotion) {
        setRejectShaking(true);
      }
      setHighlightedIndex(null);
      if (nextTags.length !== activeTags.length) {
        commitTags(nextTags);
      }
    },
    [activeTags, allowDuplicates, commitTags, props.maxTags, reducedMotion],
  );

  const handleRemoveTagAtIndex = useCallback(
    (index: number): void => {
      if (isDisabled || index < 0 || index >= activeTags.length) {
        return;
      }
      const nextTags = [...activeTags.slice(0, index), ...activeTags.slice(index + 1)];
      setHighlightedIndex(null);
      setFeedback(null);
      commitTags(nextTags);
    },
    [activeTags, commitTags, isDisabled],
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
      if (isDisabled) {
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
          commitTags(activeTags.slice(0, -1));
          setHighlightedIndex(null);
        } else {
          setHighlightedIndex(lastIndex);
        }
      }
    },
    [activeTags, addCandidates, commitTags, delimiters, draft, highlightedIndex, isDisabled],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: 6,
      width: "100%",
      fontFamily: config.typography.fontFamily.sans.join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily.sans, props.style]);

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
    <Box id={props.id} style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        radius={tokens.radii.md}
        state={frameState}
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
          minHeight: tokens.controlHeights.md,
          paddingBlock: 6,
          paddingInline: 8,
          boxSizing: "border-box",
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: isInvalid
            ? schemeTokens.ramps.danger.step8
            : schemeTokens.ramps.neutral.step6,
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

          return (
            <Box
              ariaSelected={isHighlighted}
              key={chipKey}
              style={{
                animation: reducedMotion
                  ? undefined
                  : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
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
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                  }}
                >
                  {tag}
                </TextPrimitive>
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
                  <StructuralIcon name="close" size={12} />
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
          disabled={isDisabled || atLimit}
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
          style={{
            flex: 1,
            minWidth: 100,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            fontSize: tokens.typography.md.fontSize,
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
