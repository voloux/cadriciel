import { useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive } from "@voloux/ui/primitives";
import { useVolouxContext } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import type { ReactElement } from "react";

import type { DataTableExpandButtonProps } from "../types/data_table_expand_button_props.js";

/** Opens and closes the details or the nested rows of a row. */
export function DataTableExpandButton(props: DataTableExpandButtonProps): ReactElement {
  const { ariaLabel, isExpanded, onPress, size, tabIndex, testId } = props;
  const { direction, scheme, tokens } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const schemeTokens = tokens[scheme];
  const expandedTransform = direction === "rtl" ? "rotate(-90deg)" : "rotate(90deg)";

  return (
    <PressablePrimitive
      ariaExpanded={isExpanded}
      ariaLabel={ariaLabel}
      expandHitTarget
      onHoverIn={() => {
        setIsHovered(true);
      }}
      onHoverOut={() => {
        setIsHovered(false);
      }}
      onPress={onPress}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: tokens.radii.sm,
        borderWidth: 0,
        backgroundColor: isHovered
          ? TonalFillResolver.resolve(schemeTokens, "medium")
          : "transparent",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 0,
      }}
      tabIndex={tabIndex}
      testId={testId}
      type="button"
    >
      <Box
        ariaHidden
        as="span"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          transform: isExpanded ? expandedTransform : "rotate(0deg)",
          transition: reducedMotion
            ? undefined
            : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        }}
      >
        <Icon color={schemeTokens.foregroundMuted} mirrorInRtl name="chevron-right" size={14} />
      </Box>
    </PressablePrimitive>
  );
}
