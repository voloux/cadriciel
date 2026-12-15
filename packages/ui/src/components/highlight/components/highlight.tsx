import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveHighlightMarkStyle } from "../styles/resolve-highlight-mark-style.js";
import { segmentHighlightText } from "../utils/segment-highlight-text.js";

import type { ReactElement } from "react";

import type { HighlightProps } from "../types/highlight-props.js";

export function Highlight(props: HighlightProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = config.motion.reducedMotion === "instant" || systemReducedMotion;
  const tone = props.tone ?? "warning";
  const caseSensitive = props.caseSensitive === true;

  const segments = useMemo(
    () => segmentHighlightText(props.text, props.queries, caseSensitive),
    [props.text, props.queries, caseSensitive],
  );

  const activeStyle = useMemo(() => {
    const base = resolveHighlightMarkStyle(tokens, scheme, { tone, active: true });
    if (reducedMotion) {
      return { ...base, transition: undefined };
    }
    return {
      ...base,
      animation:
        "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
    };
  }, [tokens, scheme, tone, reducedMotion]);

  const inactiveStyle = useMemo(() => {
    const base = resolveHighlightMarkStyle(tokens, scheme, { tone, active: false });
    if (reducedMotion) {
      return { ...base, transition: undefined };
    }
    return base;
  }, [tokens, scheme, tone, reducedMotion]);

  return (
    <TextPrimitive
      ariaLabel={props.ariaLabel}
      as="span"
      id={props.id}
      style={props.style}
      testId={props.testId}
    >
      {segments.map((segment) => {
        if (!segment.isMatch) {
          return (
            <TextPrimitive as="span" key={segment.key}>
              {segment.text}
            </TextPrimitive>
          );
        }

        const isActive =
          props.activeMatchIndex !== undefined && segment.matchIndex === props.activeMatchIndex;

        return (
          <TextPrimitive
            as="mark"
            key={segment.key}
            style={isActive ? activeStyle : inactiveStyle}
            testId={
              props.testId !== undefined && segment.matchIndex !== null
                ? `${props.testId}-match-${String(segment.matchIndex)}`
                : undefined
            }
          >
            {segment.text}
          </TextPrimitive>
        );
      })}
    </TextPrimitive>
  );
}
