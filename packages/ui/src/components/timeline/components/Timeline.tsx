import { useCallback, useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { toIdPart } from "../../../shared/index.js";
import { TimelineController } from "../controllers/timeline_controller.js";
import { TimelineStyleResolver } from "../styles/timeline_style_resolver.js";
import { TimelineItemRow } from "./TimelineItemRow.js";

import type { ReactElement } from "react";

import type { TimelineProps } from "../types/timeline_props.js";
import type { TimelineState } from "../types/timeline_state.js";

export function Timeline(props: TimelineProps): ReactElement {
  const { items, orientation = "vertical", ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useTactileFeedback();
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [state, controller] = useMvcController<TimelineState, TimelineController>(
    () =>
      new TimelineController({
        initialExpandedIds: items
          .filter((item) => item.defaultExpanded === true)
          .map((item) => item.id),
      }),
  );

  const isHorizontal = orientation === "horizontal";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const toggleItem = useCallback(
    (itemId: string): void => {
      controller.toggleItem(itemId, haptics.trigger);
    },
    [controller, haptics.trigger],
  );

  const listStyle = useMemo(
    () =>
      TimelineStyleResolver.resolveListStyle({
        isHorizontal,
        rowGap: tokens.spacing["4"] ?? 16,
        fontFamily,
        foreground: schemeTokens.foreground,
        style,
      }),
    [isHorizontal, tokens.spacing, fontFamily, schemeTokens.foreground, style],
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? "Timeline"}
      as="ol"
      id={id}
      ref={ref}
      role="list"
      style={listStyle}
      testId={testId}
    >
      {items.map((item, index) => (
        <TimelineItemRow
          detailsId={`${id ?? generatedId}-details-${toIdPart(item.id)}`}
          isExpanded={state.expandedIds.includes(item.id)}
          isHorizontal={isHorizontal}
          isLast={index === items.length - 1}
          item={item}
          key={item.id}
          onToggle={toggleItem}
          reducedMotion={reducedMotion}
          testId={testId}
        />
      ))}
    </Box>
  );
}
