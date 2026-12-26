import { useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  BoxStyleResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  IconSlot,
} from "../../../shared/index.js";
import { EmptyStateController } from "../controllers/empty_state_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { EmptyStateProps } from "../types/empty_state_props.js";
import type { EmptyStateState } from "../types/empty_state_state.js";

export function EmptyState(props: EmptyStateProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const compact = props.compact === true;
  const hasActions = props.primaryAction !== undefined || props.secondaryAction !== undefined;
  const tone = props.tone ?? "neutral";
  const ramp = schemeTokens.ramps[tone];

  const [state] = useMvcController<EmptyStateState, EmptyStateController>(
    () => new EmptyStateController({ compact, hasActions }),
    (instance) => {
      instance.syncOptions({ compact, hasActions });
    },
  );

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      gap: state.compact ? (tokens.spacing["2"] ?? 8) : (tokens.spacing["3"] ?? 12),
      paddingInline: state.compact ? (tokens.spacing["4"] ?? 16) : (tokens.spacing["6"] ?? 24),
      paddingBlock: state.compact ? (tokens.spacing["5"] ?? 20) : (tokens.spacing["8"] ?? 32),
      width: "100%",
      flexGrow: 1,
      boxSizing: "border-box",
    };
    return { ...base, ...box.surface };
  }, [state.compact, tokens.spacing, box]);

  const iconSize = TextScaleResolver.resolve(tokens, state.iconSize);
  const iconFrameSize = TextScaleResolver.resolveRoom(tokens, state.iconContainerSize);
  const titleId = useId();
  const titleScale = state.compact ? tokens.typography.md : tokens.typography.lg;

  return (
    <Box
      ariaLabel={props.ariaLabel}
      // A region must have an accessible name; fall back to the visible title.
      ariaLabelledBy={props.ariaLabel === undefined ? titleId : undefined}
      id={props.id}
      role="region"
      // The content stays in the middle of whatever height the app gives.
      style={{ display: "flex", flexDirection: "column", ...box.outer }}
      testId={props.testId}
    >
      <SurfaceFrame
        as="div"
        emphasis="ghost"
        radius={tokens.radii.lg}
        style={frameStyle}
        tier="base"
        tone={tone}
      >
        {props.icon !== null ? (
          <Box ariaHidden style={{ display: "inline-flex" }}>
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.full}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: iconFrameSize,
                height: iconFrameSize,
                color: ramp.step11,
              }}
              tier="base"
              tone={tone}
            >
              {props.icon !== undefined ? (
                <IconSlot color={ramp.step11} icon={props.icon} size={iconSize} />
              ) : (
                <Icon color={ramp.step11} name="inbox" size={iconSize} />
              )}
            </SurfaceFrame>
          </Box>
        ) : null}

        <TextPrimitive
          as="span"
          id={titleId}
          style={{
            ...HeadingTextStyleResolver.resolve(config, titleScale),
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
            color: schemeTokens.foreground,
          }}
        >
          {props.title}
        </TextPrimitive>

        {props.description !== undefined && props.description.length > 0 ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
              maxWidth: 420,
            }}
          >
            {props.description}
          </TextPrimitive>
        ) : null}

        {state.hasActions ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.spacing["2"] ?? 8,
              marginTop: state.compact ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["2"] ?? 8),
            }}
          >
            {props.primaryAction}
            {props.secondaryAction}
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
