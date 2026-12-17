import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { HighlightController } from "../controllers/highlight_controller.js";
import { HighlightStyleResolver } from "../styles/highlight_style_resolver.js";

import type { ReactElement } from "react";

import type { HighlightProps } from "../types/highlight_props.js";
import type { HighlightState } from "../types/highlight_state.js";
import type { HighlightStyles } from "../types/highlight_styles.js";

export function Highlight(props: HighlightProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();

  const [state] = useMvcController<HighlightState, HighlightController>(
    () =>
      new HighlightController({
        tone: props.tone,
        caseSensitive: props.caseSensitive,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
      }),
    (controller) => {
      controller.syncOptions({
        tone: props.tone,
        caseSensitive: props.caseSensitive,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
      });
    },
  );

  const segments = useMemo(
    () => HighlightController.segmentText(props.text, props.queries, state.caseSensitive),
    [props.text, props.queries, state.caseSensitive],
  );

  const styles = useMemo(
    (): HighlightStyles =>
      HighlightStyleResolver.resolve({
        tokens,
        scheme,
        tone: state.tone,
        reducedMotion: state.reducedMotion,
      }),
    [tokens, scheme, state.tone, state.reducedMotion],
  );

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
            style={isActive ? styles.activeStyle : styles.inactiveStyle}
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
