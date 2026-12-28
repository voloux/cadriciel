import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";

import type { ReactElement } from "react";

import type { SearchSuggestionRowProps } from "../types/search_suggestion_row_props.js";

export function SearchSuggestionRow(props: SearchSuggestionRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 30,
    maxMs: 180,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        display: "flex",
        width: "100%",
        animation: props.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) both",
        animationDelay: staggerDelay,
      }}
    >
      <PressablePrimitive
        ariaSelected={props.isActive}
        id={props.optionId}
        onHoverIn={() => {
          props.onActivate(props.index);
        }}
        onPress={() => {
          props.onSelect(props.query);
        }}
        role="option"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: props.gap,
          width: "100%",
          borderWidth: 0,
          borderRadius: props.borderRadius,
          paddingInline: props.paddingInline,
          paddingBlock: props.paddingBlock,
          backgroundColor: props.isActive ? props.activeBackground : "transparent",
          color: props.foreground,
          textAlign: "start",
          cursor: "pointer",
          fontFamily: props.fontFamily,
          fontSize: props.fontSize,
          transition: props.reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        tabIndex={-1}
        testId={props.testId}
        type="button"
      >
        <Icon name="clock" size="sm" />
        <TextPrimitive as="span">{props.query}</TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}
